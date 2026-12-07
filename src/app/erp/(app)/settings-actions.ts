"use server";

import { revalidateErp } from "@/lib/revalidate";
import type { StoneType, VoucherType } from "@prisma/client";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit, num, optStr, str } from "@/lib/util";
import type { ActionState } from "@/components/action-form";

// ───────── Approvals (M19) ─────────

export async function decideApproval(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("approvals.decide");
  const req = await db.approvalRequest.findUnique({ where: { id: str(fd, "id") } });
  if (!req || req.status !== "PENDING") return { error: "Already decided." };
  if (req.approverRole !== user.roleName && user.roleName !== "Administrator") return { error: `Only ${req.approverRole} (or Admin) can decide this.` };
  if (req.requestedBy === user.name && user.roleName !== "Administrator") return { error: "You cannot approve your own request (maker-checker)." };
  const ok = str(fd, "decision") === "APPROVED";
  const comment = optStr(fd, "comment");
  await db.$transaction(async (tx) => {
    await tx.approvalRequest.update({ where: { id: req.id }, data: { status: ok ? "APPROVED" : "REJECTED", decidedBy: user.name, decidedAt: new Date(), comment } });
    if (req.entity === "PurchaseRequest") await tx.purchaseRequest.update({ where: { id: req.entityId }, data: { status: ok ? "APPROVED" : "REJECTED" } });
    if (req.entity === "PurchaseOrder") await tx.purchaseOrder.update({ where: { id: req.entityId }, data: { status: ok ? "APPROVED" : "CANCELLED" } });
    if (req.entity === "Refund") await tx.refund.update({ where: { id: req.entityId }, data: { status: ok ? "APPROVED" : "REJECTED", decidedBy: user.name, decidedNote: comment } });
  });
  await audit(user.id, `approval.${ok ? "approve" : "reject"}`, req.entity, req.entityId, { comment });
  revalidateErp(["settings", "rates"]);
  return { ok: ok ? "Approved." : "Rejected." };
}

export async function saveApprovalRule(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("settings.manage");
  const id = str(fd, "id");
  const data = { kind: str(fd, "kind"), minAmount: num(fd, "minAmount"), approverRole: str(fd, "approverRole"), description: optStr(fd, "description"), active: fd.getAll("active").includes("on") || !id };
  if (!data.kind || !data.approverRole) return { error: "Kind and approver role are required." };
  if (id) await db.approvalRule.update({ where: { id }, data });
  else await db.approvalRule.create({ data });
  await audit(user.id, "settings.approvalRule", "ApprovalRule", id || data.kind, data);
  revalidateErp(["settings", "rates"]);
  return { ok: "Rule saved." };
}

// ───────── Company detail, freeze date, exchange policy ─────────

export async function saveCompany(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("settings.manage");
  const gstin = str(fd, "gstin").toUpperCase();
  if (gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) return { error: "GSTIN format is invalid." };
  const data = {
    name: str(fd, "name"),
    legalName: optStr(fd, "legalName"),
    gstin: gstin || null,
    pan: optStr(fd, "pan")?.toUpperCase() ?? null,
    stateName: str(fd, "stateName"),
    stateCode: str(fd, "stateCode"),
    address: optStr(fd, "address"),
    phone: optStr(fd, "phone"),
    email: optStr(fd, "email"),
    fyStart: new Date(str(fd, "fyStart")),
    freezeDate: str(fd, "freezeDate") ? new Date(str(fd, "freezeDate")) : null,
    declaration: optStr(fd, "declaration"),
    exchangeGoldPct: num(fd, "exchangeGoldPct"),
    exchangeDiamondPct: num(fd, "exchangeDiamondPct"),
    buybackGoldPct: num(fd, "buybackGoldPct"),
    buybackDiamondPct: num(fd, "buybackDiamondPct"),
    repairGstPct: num(fd, "repairGstPct"),
  };
  if (!data.name || isNaN(data.fyStart.getTime())) return { error: "Name and financial-year start are required." };
  await db.companySetting.upsert({ where: { id: "default" }, create: { id: "default", ...data }, update: data });
  await audit(user.id, "settings.company", "CompanySetting", "default", { freezeDate: data.freezeDate });
  revalidateErp(["settings", "rates"]);
  return { ok: "Company settings saved." };
}

// ───────── Voucher series (Utilities → Voucher Setup) ─────────

export async function saveSeries(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("settings.manage");
  const id = str(fd, "id");
  const data = { type: str(fd, "type") as VoucherType, name: str(fd, "name").toUpperCase(), prefix: str(fd, "prefix"), nextNo: Math.max(1, Math.round(num(fd, "nextNo")) || 1), active: fd.getAll("active").includes("on") || !id };
  if (!data.name || !data.prefix) return { error: "Name and prefix are required." };
  try {
    if (id) await db.voucherSeries.update({ where: { id }, data });
    else await db.voucherSeries.create({ data });
  } catch {
    return { error: "A series with that name already exists for this voucher type." };
  }
  await audit(user.id, "settings.series", "VoucherSeries", id || data.name, data);
  revalidateErp(["settings", "rates"]);
  return { ok: "Series saved." };
}

// ───────── Dia / Stone setup (rate chart) ─────────

export async function saveStoneRate(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("settings.manage");
  const id = str(fd, "id");
  const data = { stoneType: (str(fd, "stoneType") || "DIAMOND") as StoneType, shape: str(fd, "shape") || "Round", quality: str(fd, "quality"), sizeFrom: num(fd, "sizeFrom"), sizeTo: num(fd, "sizeTo"), costPerCarat: num(fd, "costPerCarat"), salePerCarat: num(fd, "salePerCarat") };
  if (!data.quality || data.sizeTo < data.sizeFrom) return { error: "Quality is required and size-to must be ≥ size-from." };
  if (id) await db.stoneRate.update({ where: { id }, data });
  else await db.stoneRate.create({ data });
  await audit(user.id, "settings.stoneRate", "StoneRate", id || data.quality, data);
  revalidateErp(["settings", "rates"]);
  return { ok: "Rate saved." };
}

export async function deleteStoneRate(fd: FormData) {
  await requireStaff("settings.manage");
  await db.stoneRate.delete({ where: { id: str(fd, "id") } });
  revalidateErp(["settings", "rates"]);
}
