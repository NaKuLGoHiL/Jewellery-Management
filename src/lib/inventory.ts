import "server-only";
import type { ItemStatus, MovementType, Prisma } from "@prisma/client";
import { db } from "./db";
import { nextNumber } from "./util";

type Tx = Prisma.TransactionClient;

export class StockError extends Error {}

/**
 * Moves one item from an expected status to a new status, atomically.
 * The conditional update means two channels (store POS and website) can
 * never both claim the same piece: the loser gets a StockError.
 */
export async function moveItem(
  tx: Tx,
  opts: {
    itemId: string;
    from: ItemStatus[];
    to: ItemStatus;
    type: MovementType;
    userId?: string | null;
    toLocationId?: string; // changes the item's location
    transitToLocationId?: string; // recorded on the movement only (dispatch)
    reference?: string;
    note?: string;
  },
) {
  const item = await tx.inventoryItem.findUnique({ where: { id: opts.itemId } });
  if (!item) throw new StockError("Item not found.");

  const res = await tx.inventoryItem.updateMany({
    where: { id: opts.itemId, status: { in: opts.from } },
    data: { status: opts.to, ...(opts.toLocationId && { locationId: opts.toLocationId }) },
  });
  if (res.count !== 1) {
    throw new StockError(`Item ${item.tagNumber} is ${item.status.toLowerCase().replace("_", " ")}, not available for this action.`);
  }

  await tx.stockMovement.create({
    data: {
      itemId: item.id,
      type: opts.type,
      fromLocationId: item.locationId,
      toLocationId: opts.toLocationId ?? opts.transitToLocationId ?? item.locationId,
      statusAfter: opts.to,
      reference: opts.reference,
      note: opts.note,
      userId: opts.userId ?? null,
    },
  });
  return item;
}

/** Creates tagged items for a SKU at a location (finished-goods receipt). */
export async function receiveStock(opts: {
  variantId: string;
  locationId: string;
  quantity: number;
  userId: string;
  costPrice?: number | null;
  huidPrefix?: string | null;
  certificateNo?: string | null;
  certLab?: string | null;
  reference?: string | null;
}) {
  const variant = await db.productVariant.findUnique({ where: { id: opts.variantId } });
  if (!variant) throw new StockError("SKU not found.");
  return db.$transaction(async (tx) => {
    const tags: string[] = [];
    for (let i = 0; i < opts.quantity; i++) {
      const tagNumber = await nextNumber("tag", "TG", 7, tx);
      const item = await tx.inventoryItem.create({
        data: {
          tagNumber,
          variantId: variant.id,
          locationId: opts.locationId,
          grossWeight: variant.grossWeight,
          netWeight: variant.netWeight,
          costPrice: opts.costPrice ?? null,
          huid: opts.huidPrefix ? `${opts.huidPrefix}${String(i + 1).padStart(2, "0")}` : null,
          certificateNo: opts.certificateNo ?? null,
          certLab: opts.certLab ?? null,
        },
      });
      await tx.stockMovement.create({
        data: {
          itemId: item.id,
          type: "RECEIPT",
          toLocationId: opts.locationId,
          statusAfter: "IN_STOCK",
          reference: opts.reference ?? undefined,
          userId: opts.userId,
        },
      });
      tags.push(tagNumber);
    }
    return tags;
  });
}

/** Picks the first available piece of a SKU, preferring warehouses, and reserves it. */
export async function reserveAnyPiece(tx: Tx, variantId: string, reference: string) {
  const candidates = await tx.inventoryItem.findMany({
    where: { variantId, status: "IN_STOCK" },
    include: { location: true },
    orderBy: { receivedAt: "asc" }, // FIFO
    take: 10,
  });
  candidates.sort((a, b) => (a.location.type === "WAREHOUSE" ? -1 : 0) - (b.location.type === "WAREHOUSE" ? -1 : 0));
  for (const c of candidates) {
    try {
      await moveItem(tx, { itemId: c.id, from: ["IN_STOCK"], to: "RESERVED", type: "RESERVE", reference });
      return c;
    } catch (e) {
      if (!(e instanceof StockError)) throw e; // someone else grabbed it; try the next one
    }
  }
  return null;
}

/** Destination of an item currently in transit (from its dispatch movement). */
export async function transitDestination(itemId: string) {
  const m = await db.stockMovement.findFirst({
    where: { itemId, type: "TRANSFER_OUT" },
    orderBy: { createdAt: "desc" },
    include: { toLocation: true },
  });
  return m?.toLocation ?? null;
}
