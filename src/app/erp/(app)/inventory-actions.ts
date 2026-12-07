"use server";

import { revalidateErp } from "@/lib/revalidate";
import type { LocationType } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff, type StaffUser } from "@/lib/auth";
import { moveItem, receiveStock, StockError, transitDestination } from "@/lib/inventory";
import { GST_RATE, computePrice, currentRates } from "@/lib/pricing";
import { audit, nextNumber, num, optStr, str } from "@/lib/util";
import { money } from "@/lib/format";
import type { ActionState } from "@/components/action-form";

/** Staff tied to a location may only act on stock at that location. */
function checkLocation(me: StaffUser, locationId: string) {
  if (me.locationId && me.locationId !== locationId) {
    throw new StockError("This item is at another location. You can only act on stock at your own location.");
  }
}

async function findItem(tagOrId: string) {
  return db.inventoryItem.findFirst({
    where: { OR: [{ id: tagOrId }, { tagNumber: tagOrId.toUpperCase() }] },
  });
}

function fail(e: unknown): ActionState {
  if (e instanceof StockError) return { error: e.message };
  throw e;
}

export async function receiveStockAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("inventory.receive");
  const variantId = str(fd, "variantId");
  const locationId = str(fd, "locationId");
  const quantity = Math.round(num(fd, "quantity"));
  if (!variantId || !locationId) return { error: "Choose a SKU and a location." };
  if (quantity < 1 || quantity > 100) return { error: "Quantity must be between 1 and 100." };
  try {
    checkLocation(me, locationId);
    const tags = await receiveStock({
      variantId,
      locationId,
      quantity,
      userId: me.id,
      costPrice: num(fd, "costPrice") || null,
      huidPrefix: optStr(fd, "huidPrefix"),
      certificateNo: optStr(fd, "certificateNo"),
      certLab: optStr(fd, "certLab"),
      reference: optStr(fd, "reference"),
    });
    await audit(me.id, "inventory.receive", "ProductVariant", variantId, { locationId, tags });
    revalidateErp(["stock", "sales"]);
    return { ok: `Received ${tags.length} piece(s): ${tags.join(", ")}` };
  } catch (e) {
    return fail(e);
  }
}

export async function transferItem(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("inventory.transfer");
  const item = await findItem(str(fd, "item"));
  const toLocationId = str(fd, "toLocationId");
  if (!item) return { error: "Item not found." };
  if (item.locationId === toLocationId) return { error: "Item is already at that location." };
  try {
    checkLocation(me, item.locationId);
    await db.$transaction((tx) =>
      moveItem(tx, {
        itemId: item.id,
        from: ["IN_STOCK"],
        to: "IN_TRANSIT",
        type: "TRANSFER_OUT",
        transitToLocationId: toLocationId,
        userId: me.id,
        note: optStr(fd, "note") ?? undefined,
      }),
    );
    await audit(me.id, "inventory.transfer_out", "InventoryItem", item.id, { toLocationId });
    revalidateErp(["stock", "sales"]);
    return { ok: `${item.tagNumber} dispatched. It must be received at the destination.` };
  } catch (e) {
    return fail(e);
  }
}

export async function receiveTransfer(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("inventory.transfer");
  const item = await findItem(str(fd, "item"));
  if (!item) return { error: "Item not found." };
  const dest = await transitDestination(item.id);
  if (!dest) return { error: "No transfer found for this item." };
  try {
    checkLocation(me, dest.id);
    await db.$transaction((tx) =>
      moveItem(tx, { itemId: item.id, from: ["IN_TRANSIT"], to: "IN_STOCK", type: "TRANSFER_IN", toLocationId: dest.id, userId: me.id }),
    );
    await audit(me.id, "inventory.transfer_in", "InventoryItem", item.id, { locationId: dest.id });
    revalidateErp(["stock", "sales"]);
    return { ok: `${item.tagNumber} received at ${dest.name}.` };
  } catch (e) {
    return fail(e);
  }
}

export async function adjustItem(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("inventory.adjust");
  const item = await findItem(str(fd, "item"));
  const to = str(fd, "to") as "DAMAGED" | "LOST" | "IN_STOCK";
  const note = str(fd, "note");
  if (!item) return { error: "Item not found." };
  if (!["DAMAGED", "LOST", "IN_STOCK"].includes(to)) return { error: "Invalid adjustment." };
  if (!note) return { error: "A reason is required for stock adjustments." };
  try {
    checkLocation(me, item.locationId);
    await db.$transaction((tx) =>
      moveItem(tx, {
        itemId: item.id,
        from: to === "IN_STOCK" ? ["DAMAGED", "LOST"] : ["IN_STOCK"],
        to,
        type: "ADJUSTMENT",
        userId: me.id,
        note,
      }),
    );
    await audit(me.id, "inventory.adjust", "InventoryItem", item.id, { to, note });
    revalidateErp(["stock", "sales"]);
    return { ok: `${item.tagNumber} marked ${to.toLowerCase().replace("_", " ")}.` };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Quick in-store sale by tag scan. Creates a STORE order so the sale is
 * recorded, and the piece immediately disappears from online availability.
 */
export async function sellInStore(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("inventory.sell");
  const item = await db.inventoryItem.findFirst({
    where: { tagNumber: str(fd, "item").toUpperCase() },
    include: { variant: { include: { product: true, stones: true } } },
  });
  if (!item) return { error: "No item with that tag number." };
  try {
    checkLocation(me, item.locationId);
    const rates = await currentRates();
    const price = computePrice(rates, item.variant.product, item.netWeight, item.variant.stones);
    const order = await db.$transaction(async (tx) => {
      const orderNumber = await nextNumber("store_order", "ST-", 6, tx);
      await moveItem(tx, { itemId: item.id, from: ["IN_STOCK"], to: "SOLD", type: "SALE", userId: me.id, reference: orderNumber });
      return tx.order.create({
        data: {
          orderNumber,
          channel: "STORE",
          status: "DELIVERED",
          paymentStatus: "PAID",
          fulfilmentLocationId: item.locationId,
          subtotal: price.price,
          tax: price.tax,
          total: price.total,
          shippingName: optStr(fd, "customerName"),
          items: {
            create: {
              variantId: item.variantId,
              inventoryItemId: item.id,
              metalValue: price.metalValue,
              makingCharge: price.makingCharge,
              stoneValue: price.stoneValue,
              price: price.price,
            },
          },
          payments: { create: { amount: price.total, method: str(fd, "method") || "CASH", status: "PAID" } },
          events: { create: { status: "DELIVERED", note: `Sold in store by ${me.name}` } },
        },
      });
    });
    await audit(me.id, "store.sale", "Order", order.id, { tag: item.tagNumber, total: price.total, gst: GST_RATE });
    revalidateErp(["stock", "sales"]);
    return { ok: `Sold ${item.tagNumber} for ${money(price.total)} (incl. GST). Bill ${order.orderNumber}.` };
  } catch (e) {
    return fail(e);
  }
}

export async function createLocation(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("locations.manage");
  const code = str(fd, "code").toUpperCase();
  const name = str(fd, "name");
  const type = str(fd, "type") as LocationType;
  if (!code || !name || !["HEAD_OFFICE", "WAREHOUSE", "STORE"].includes(type)) return { error: "Code, name and type are required." };
  if (await db.location.findUnique({ where: { code } })) return { error: "Location code already exists." };
  const loc = await db.location.create({ data: { code, name, type, address: optStr(fd, "address") } });
  await audit(me.id, "location.create", "Location", loc.id, { code, name, type });
  revalidateErp(["stock", "sales"]);
  return { ok: `${name} created.` };
}
