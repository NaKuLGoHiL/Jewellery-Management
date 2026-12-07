"use server";

import { revalidateErp } from "@/lib/revalidate";
import type { OrderStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { moveItem, StockError } from "@/lib/inventory";
import { audit, optStr, str } from "@/lib/util";
import type { ActionState } from "@/components/action-form";

const NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
  CONFIRMED: "PACKED",
  PACKED: "SHIPPED",
  SHIPPED: "DELIVERED",
};

export async function advanceOrder(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("orders.manage");
  const id = str(fd, "id");
  const order = await db.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) return { error: "Order not found." };
  const to = NEXT[order.status];
  if (!to) return { error: `Cannot advance an order that is ${order.status.toLowerCase()}.` };
  const trackingNumber = optStr(fd, "trackingNumber");
  if (to === "SHIPPED" && !trackingNumber) return { error: "Enter the courier tracking number to ship." };

  try {
    await db.$transaction(async (tx) => {
      // When the parcel leaves, the reserved pieces become sold
      if (to === "SHIPPED") {
        for (const it of order.items) {
          await moveItem(tx, { itemId: it.inventoryItemId, from: ["RESERVED"], to: "SOLD", type: "SALE", userId: me.id, reference: order.orderNumber });
        }
      }
      await tx.order.update({ where: { id }, data: { status: to, ...(trackingNumber && { trackingNumber }) } });
      await tx.orderEvent.create({ data: { orderId: id, status: to, note: trackingNumber ? `Tracking ${trackingNumber}` : `Updated by ${me.name}` } });
    });
  } catch (e) {
    if (e instanceof StockError) return { error: e.message };
    throw e;
  }
  await audit(me.id, `order.${to.toLowerCase()}`, "Order", id);
  revalidateErp(["orders", "stock"]);
  return { ok: `Order marked ${to.toLowerCase()}.` };
}

export async function cancelOrder(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("orders.manage");
  const id = str(fd, "id");
  const reason = str(fd, "reason");
  if (!reason) return { error: "A cancellation reason is required." };
  const order = await db.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) return { error: "Order not found." };
  if (!["PENDING_PAYMENT", "CONFIRMED", "PACKED"].includes(order.status)) {
    return { error: "Shipped or completed orders must go through returns, not cancellation." };
  }
  await db.$transaction(async (tx) => {
    for (const it of order.items) {
      await moveItem(tx, { itemId: it.inventoryItemId, from: ["RESERVED"], to: "IN_STOCK", type: "RELEASE", userId: me.id, reference: order.orderNumber, note: reason });
    }
    const refund = order.paymentStatus === "PAID";
    await tx.order.update({ where: { id }, data: { status: "CANCELLED", paymentStatus: refund ? "REFUNDED" : order.paymentStatus } });
    if (refund) {
      // Prototype: the payment gateway refund is simulated
      await tx.payment.create({ data: { orderId: id, amount: order.total.negated(), method: "MOCK", status: "REFUNDED", gatewayRef: `RF-${Date.now()}` } });
    }
    await tx.orderEvent.create({ data: { orderId: id, status: "CANCELLED", note: reason } });
  });
  await audit(me.id, "order.cancel", "Order", id, { reason });
  revalidateErp(["orders", "stock"]);
  return { ok: "Order cancelled and stock released." };
}
