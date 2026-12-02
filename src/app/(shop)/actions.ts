"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { endCustomerSession, getCustomer, startCustomerSession } from "@/lib/auth";
import { moveItem, reserveAnyPiece } from "@/lib/inventory";
import { computePrice, currentRates } from "@/lib/pricing";
import { availability, expireStaleReservations, getCart, getWishlist, setCart, setWishlist } from "@/lib/shop";
import { audit, nextNumber, str } from "@/lib/util";
import type { ActionState } from "@/components/action-form";

// ───────────── Cart & wishlist ─────────────

export async function addToCart(_: ActionState, fd: FormData): Promise<ActionState> {
  const variantId = str(fd, "variantId");
  const variant = await db.productVariant.findUnique({ where: { id: variantId }, include: { product: true } });
  if (!variant || !variant.active || variant.product.status !== "ACTIVE" || !variant.product.onlineVisible) {
    return { error: "This item is not available." };
  }
  const stock = (await availability([variantId])).get(variantId) ?? 0;
  const cart = await getCart();
  const line = cart.find((l) => l.v === variantId);
  const want = (line?.q ?? 0) + 1;
  if (want > stock) return { error: stock === 0 ? "Sorry, this piece just sold out." : `Only ${stock} available.` };
  if (line) line.q = want;
  else cart.push({ v: variantId, q: 1 });
  await setCart(cart);
  revalidatePath("/", "layout");
  return { ok: "Added to your bag." };
}

export async function updateCartLine(fd: FormData) {
  const variantId = str(fd, "variantId");
  const q = Math.max(0, Math.min(10, Math.round(Number(str(fd, "q")) || 0)));
  const cart = (await getCart()).map((l) => (l.v === variantId ? { ...l, q } : l)).filter((l) => l.q > 0);
  await setCart(cart);
  revalidatePath("/", "layout");
}

export async function toggleWishlist(fd: FormData) {
  const productId = str(fd, "productId");
  const list = await getWishlist();
  await setWishlist(list.includes(productId) ? list.filter((x) => x !== productId) : [...list, productId]);
  revalidatePath("/", "layout");
}

// ───────────── Customer accounts ─────────────

function safeNext(next: string) {
  return next.startsWith("/") && !next.startsWith("//") ? next : "/account";
}

export async function registerCustomer(_: ActionState, fd: FormData): Promise<ActionState> {
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  if (!name || !email) return { error: "Name and email are required." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  const existing = await db.customer.findUnique({ where: { email } });
  if (existing?.passwordHash) return { error: "An account with this email already exists. Please sign in." };
  const data = {
    name,
    email,
    phone: str(fd, "phone") || null,
    marketingConsent: fd.get("marketingConsent") === "on",
    passwordHash: await bcrypt.hash(password, 10),
  };
  const c = existing
    ? await db.customer.update({ where: { id: existing.id }, data })
    : await db.customer.create({ data });
  await startCustomerSession(c.id);
  redirect(safeNext(str(fd, "next")));
}

export async function loginCustomer(_: ActionState, fd: FormData): Promise<ActionState> {
  const email = str(fd, "email").toLowerCase();
  const c = await db.customer.findUnique({ where: { email } });
  if (!c?.passwordHash || !(await bcrypt.compare(str(fd, "password"), c.passwordHash))) {
    return { error: "Invalid email or password." };
  }
  await startCustomerSession(c.id);
  redirect(safeNext(str(fd, "next")));
}

export async function logoutCustomer() {
  await endCustomerSession();
  redirect("/");
}

// ───────────── Checkout ─────────────

/**
 * Places an online order: re-prices the cart from today's rates and reserves
 * one specific tagged piece per unit inside a single transaction. If any piece
 * cannot be reserved (e.g. it was just sold in a store), nothing is reserved.
 */
export async function placeOrder(_: ActionState, fd: FormData): Promise<ActionState> {
  const customer = await getCustomer();
  if (!customer) redirect("/account/login?next=/checkout");
  const shippingName = str(fd, "shippingName");
  const shippingPhone = str(fd, "shippingPhone");
  const shippingAddress = str(fd, "shippingAddress");
  if (!shippingName || !shippingPhone || !shippingAddress) return { error: "Please complete the delivery details." };

  const cart = await getCart();
  if (cart.length === 0) return { error: "Your bag is empty." };

  await expireStaleReservations();
  const rates = await currentRates();
  const variants = await db.productVariant.findMany({
    where: { id: { in: cart.map((l) => l.v) } },
    include: { product: true, stones: true },
  });

  let order;
  try {
    order = await db.$transaction(async (tx) => {
      const orderNumber = await nextNumber("web_order", "WEB-", 6, tx);
      const items = [];
      let tax = 0;
      for (const line of cart) {
        const v = variants.find((x) => x.id === line.v);
        if (!v || !v.active || v.product.status !== "ACTIVE" || !v.product.onlineVisible) {
          throw new Error("An item in your bag is no longer available.");
        }
        const price = computePrice(rates, v.product, v.netWeight, v.stones);
        for (let i = 0; i < line.q; i++) {
          const piece = await reserveAnyPiece(tx, v.id, orderNumber);
          if (!piece) throw new Error(`Sorry — ${v.product.name} (${v.size ?? v.sku}) just sold out. Please update your bag.`);
          items.push({ variantId: v.id, inventoryItemId: piece.id, metalValue: price.metalValue, makingCharge: price.makingCharge, stoneValue: price.stoneValue, price: price.price });
          tax += price.tax;
        }
      }
      const subtotal = items.reduce((s, i) => s + i.price, 0);
      return tx.order.create({
        data: {
          orderNumber,
          channel: "ONLINE",
          customerId: customer.id,
          subtotal,
          tax,
          total: subtotal + tax,
          shippingName,
          shippingPhone,
          shippingAddress,
          items: { create: items },
          events: { create: { status: "PENDING_PAYMENT", note: "Order placed; pieces reserved" } },
        },
      });
    });
  } catch (e) {
    return { error: (e as Error).message };
  }
  await audit(null, "order.place", "Order", order.id, { orderNumber: order.orderNumber, customer: customer.email });
  await setCart([]);
  redirect(`/account/orders/${order.orderNumber}/pay`);
}

/**
 * Simulated payment gateway callback. In production this is replaced by the
 * gateway's webhook (Razorpay / Stripe) after verifying its signature.
 */
export async function completePayment(fd: FormData) {
  const customer = await getCustomer();
  if (!customer) redirect("/account/login");
  const orderNumber = str(fd, "orderNumber");
  const success = str(fd, "result") === "success";
  const order = await db.order.findFirst({ where: { orderNumber, customerId: customer.id }, include: { items: true } });
  if (!order || order.status !== "PENDING_PAYMENT") redirect(`/account/orders/${orderNumber}`);

  await db.$transaction(async (tx) => {
    const res = await tx.order.updateMany({
      where: { id: order.id, status: "PENDING_PAYMENT" },
      data: success ? { status: "CONFIRMED", paymentStatus: "PAID" } : { status: "CANCELLED", paymentStatus: "FAILED" },
    });
    if (res.count !== 1) return;
    await tx.payment.create({
      data: { orderId: order.id, amount: order.total, method: "MOCK", status: success ? "PAID" : "FAILED", gatewayRef: `PG-${Date.now()}` },
    });
    if (!success) {
      for (const it of order.items) {
        await moveItem(tx, { itemId: it.inventoryItemId, from: ["RESERVED"], to: "IN_STOCK", type: "RELEASE", reference: order.orderNumber, note: "Payment failed" });
      }
    }
    await tx.orderEvent.create({
      data: { orderId: order.id, status: success ? "CONFIRMED" : "CANCELLED", note: success ? "Payment received" : "Payment failed; items released" },
    });
  });
  await audit(null, success ? "payment.success" : "payment.failed", "Order", order.id, { orderNumber });
  redirect(`/account/orders/${orderNumber}`);
}
