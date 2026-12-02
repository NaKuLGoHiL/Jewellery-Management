"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { audit, nextNumber, num, optStr, str } from "@/lib/util";
import type { ActionState } from "@/components/action-form";

/** Taging → Tag Modification: correct weights / stones / prices on a tag, with history. */
export async function modifyTag(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("inventory.adjust");
  const item = await db.inventoryItem.findUnique({ where: { id: str(fd, "id") } });
  if (!item) return { error: "Tag not found." };
  if (!["IN_STOCK", "RESERVED"].includes(item.status)) return { error: "Only pieces in stock can be modified." };
  const huid = str(fd, "huid").toUpperCase();
  if (huid && !/^[A-Z0-9]{6}$/.test(huid)) return { error: "HUID must be 6 letters/digits." };
  const data = {
    grossWeight: num(fd, "grossWeight"),
    netWeight: num(fd, "netWeight"),
    diamondCts: num(fd, "diamondCts"),
    stoneCts: num(fd, "stoneCts"),
    diamondQuality: optStr(fd, "diamondQuality"),
    huid: huid || null,
    certificateNo: optStr(fd, "certificateNo"),
    certLab: optStr(fd, "certLab"),
    costPrice: num(fd, "costPrice") || null,
    labourCost: num(fd, "labourCost") || null,
    mrp: num(fd, "mrp") || null,
    rfid: optStr(fd, "rfid"),
    karigarName: optStr(fd, "karigarName"),
    remarks: optStr(fd, "remarks"),
  };
  if (data.netWeight > data.grossWeight) return { error: "Net weight cannot exceed gross weight." };
  const changes = (Object.keys(data) as (keyof typeof data)[])
    .filter((k) => String(item[k] ?? "") !== String(data[k] ?? "") && !(n(item[k]) === n(data[k]) && typeof data[k] === "number"))
    .map((k) => `${k}: ${item[k] ?? "—"} → ${data[k] ?? "—"}`);
  if (!changes.length) return { ok: "Nothing changed." };
  await db.$transaction([
    db.inventoryItem.update({ where: { id: item.id }, data }),
    db.stockMovement.create({ data: { itemId: item.id, type: "MODIFY", statusAfter: item.status, reference: "Tag modification", note: changes.join("; ").slice(0, 500), userId: user.id } }),
  ]);
  await audit(user.id, "tag.modify", "InventoryItem", item.id, { changes });
  revalidatePath("/erp/tag-query");
  return { ok: `Updated: ${changes.length} field(s).` };
}

// ── Physical stock (scan audit) ──

export async function startAudit(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("inventory.adjust");
  const locationId = str(fd, "locationId");
  if (await db.stockAudit.findFirst({ where: { locationId, status: "OPEN" } })) return { error: "An audit is already open for this site." };
  const a = await db.stockAudit.create({ data: { auditNo: await nextNumber("audit", "PS", 5), locationId, startedBy: user.name } });
  redirect(`/erp/stock-audit?id=${a.id}`);
}

export async function scanAudit(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireStaff("inventory.adjust");
  const a = await db.stockAudit.findUnique({ where: { id: str(fd, "auditId") } });
  if (!a || a.status !== "OPEN") return { error: "Audit is closed." };
  const tags = str(fd, "tags").split(/[\s,]+/).map((t) => t.trim().toUpperCase()).filter(Boolean);
  if (!tags.length) return { error: "Scan or paste tag numbers." };
  const items = await db.inventoryItem.findMany({ where: { OR: [{ tagNumber: { in: tags } }, { rfid: { in: tags } }] } });
  let found = 0;
  for (const t of tags) {
    const it = items.find((i) => i.tagNumber === t || i.rfid?.toUpperCase() === t);
    const result = !it ? "UNKNOWN" : !["IN_STOCK", "RESERVED"].includes(it.status) ? "NOT_IN_STOCK" : it.locationId !== a.locationId ? "WRONG_LOCATION" : "FOUND";
    if (result === "FOUND") found++;
    await db.stockAuditScan.upsert({ where: { auditId_tagNumber: { auditId: a.id, tagNumber: it?.tagNumber ?? t } }, create: { auditId: a.id, tagNumber: it?.tagNumber ?? t, result }, update: { result } });
  }
  revalidatePath("/erp/stock-audit");
  return { ok: `${tags.length} scanned · ${found} matched.` };
}

/** Closes the audit; optionally marks unscanned pieces as LOST (needs inventory.manage). */
export async function closeAudit(fd: FormData) {
  const user = await requireStaff("inventory.adjust");
  const a = await db.stockAudit.findUnique({ where: { id: str(fd, "auditId") }, include: { scans: true } });
  if (!a || a.status !== "OPEN") return;
  if (fd.getAll("markLost").includes("on")) {
    const scanned = a.scans.map((s) => s.tagNumber);
    const missing = await db.inventoryItem.findMany({ where: { locationId: a.locationId, status: "IN_STOCK", tagNumber: { notIn: scanned } } });
    for (const m of missing) {
      await db.inventoryItem.update({ where: { id: m.id }, data: { status: "LOST" } });
      await db.stockMovement.create({ data: { itemId: m.id, type: "ADJUSTMENT", fromLocationId: a.locationId, statusAfter: "LOST", reference: a.auditNo, note: "Not found in physical stock", userId: user.id } });
    }
  }
  await db.stockAudit.update({ where: { id: a.id }, data: { status: "CLOSED", closedAt: new Date() } });
  await audit(user.id, "stockaudit.close", "StockAudit", a.id);
  revalidatePath("/erp/stock-audit");
}

export async function setReorderLevel(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireStaff("inventory.adjust");
  const categoryId = str(fd, "categoryId");
  const locationId = str(fd, "locationId");
  const purity = str(fd, "purity") || "ANY";
  const minPieces = Math.round(num(fd, "minPieces"));
  if (!categoryId || !locationId) return { error: "Choose category and site." };
  await db.reorderLevel.upsert({ where: { categoryId_locationId_purity: { categoryId, locationId, purity } }, create: { categoryId, locationId, purity, minPieces }, update: { minPieces } });
  revalidatePath("/erp/reorder");
  return { ok: "Saved." };
}
