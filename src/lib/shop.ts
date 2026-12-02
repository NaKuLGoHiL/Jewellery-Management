import "server-only";
import { cookies } from "next/headers";
import { db } from "./db";
import { computePrice, currentRates } from "./pricing";
import { moveItem } from "./inventory";

export type CartLine = { v: string; q: number };
const CART = "cart";
const WISH = "wishlist";
const RESERVATION_MINUTES = 15;

async function readJson<T>(name: string, fallback: T): Promise<T> {
  try {
    const raw = (await cookies()).get(name)?.value;
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
async function writeJson(name: string, value: unknown) {
  (await cookies()).set(name, JSON.stringify(value), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function getCart() {
  const lines = await readJson<CartLine[]>(CART, []);
  return Array.isArray(lines) ? lines.filter((l) => typeof l.v === "string" && l.q > 0).slice(0, 30) : [];
}
export const setCart = (lines: CartLine[]) => writeJson(CART, lines);
export async function getWishlist() {
  const ids = await readJson<string[]>(WISH, []);
  return Array.isArray(ids) ? ids.filter((x) => typeof x === "string").slice(0, 100) : [];
}
export const setWishlist = (ids: string[]) => writeJson(WISH, ids);

/** Number of pieces of each SKU that can be sold online right now. */
export async function availability(variantIds: string[]) {
  const rows = await db.inventoryItem.groupBy({
    by: ["variantId"],
    where: { variantId: { in: variantIds }, status: "IN_STOCK" },
    _count: true,
  });
  return new Map(rows.map((r) => [r.variantId, r._count]));
}

/** Cart lines with live prices and stock. */
export async function cartDetails() {
  const lines = await getCart();
  if (lines.length === 0) return { items: [], subtotal: 0, tax: 0, total: 0 };
  const [variants, rates, avail] = await Promise.all([
    db.productVariant.findMany({
      where: { id: { in: lines.map((l) => l.v) } },
      include: { stones: true, product: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 }, category: true } } },
    }),
    currentRates(),
    availability(lines.map((l) => l.v)),
  ]);
  const items = lines.flatMap((l) => {
    const v = variants.find((x) => x.id === l.v);
    if (!v) return [];
    const price = computePrice(rates, v.product, v.netWeight, v.stones);
    const sellable = v.active && v.product.status === "ACTIVE" && v.product.onlineVisible;
    return [{ line: l, variant: v, price, available: sellable ? (avail.get(v.id) ?? 0) : 0 }];
  });
  const subtotal = items.reduce((s, i) => s + i.price.price * i.line.q, 0);
  const tax = items.reduce((s, i) => s + i.price.tax * i.line.q, 0);
  return { items, subtotal, tax, total: subtotal + tax };
}

/** Releases pieces held by online orders that were never paid. */
export async function expireStaleReservations() {
  const cutoff = new Date(Date.now() - RESERVATION_MINUTES * 60_000);
  const stale = await db.order.findMany({
    where: { channel: "ONLINE", status: "PENDING_PAYMENT", createdAt: { lt: cutoff } },
    include: { items: true },
    take: 50,
  });
  for (const o of stale) {
    await db.$transaction(async (tx) => {
      const res = await tx.order.updateMany({
        where: { id: o.id, status: "PENDING_PAYMENT" },
        data: { status: "CANCELLED", paymentStatus: "FAILED" },
      });
      if (res.count !== 1) return;
      for (const it of o.items) {
        await moveItem(tx, { itemId: it.inventoryItemId, from: ["RESERVED"], to: "IN_STOCK", type: "RELEASE", reference: o.orderNumber, note: "Payment window expired" });
      }
      await tx.orderEvent.create({ data: { orderId: o.id, status: "CANCELLED", note: "Payment not completed in time; items released" } });
    });
  }
}

export const RESERVATION_WINDOW = RESERVATION_MINUTES;
