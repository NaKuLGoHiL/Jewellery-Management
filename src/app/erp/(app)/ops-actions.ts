"use server";

import { revalidateErp } from "@/lib/revalidate";
import { redirect } from "next/navigation";
import type { RawMaterialType } from "@prisma/client";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { ErpError, TOUCH, approverFor, n, r2, r3, requestApproval } from "@/lib/erp";
import { StockError } from "@/lib/inventory";
import { audit, nextNumber, num, optStr, str } from "@/lib/util";
import { adjustRaw, postVoucher } from "@/lib/voucher-engine";
import { emptyLine } from "@/lib/voucher-calc";
import type { ActionState } from "@/components/action-form";

const fail = (e: unknown): ActionState => {
  if (e instanceof ErpError || e instanceof StockError) return { error: e.message };
  throw e;
};
/** Rows posted as name="field[]" arrays. */
const rows = (fd: FormData, ...keys: string[]) => {
  const cols = keys.map((k) => fd.getAll(`${k}[]`).map(String));
  return cols[0].map((_, i) => Object.fromEntries(keys.map((k, j) => [k, (cols[j][i] ?? "").trim()])));
};

// ───────────────────────── Raw material (M4) ─────────────────────────

export async function createRawMaterial(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("rawmaterial.manage");
  const code = str(fd, "code").toUpperCase();
  if (!code || !str(fd, "name")) return { error: "Code and name are required." };
  if (await db.rawMaterial.findUnique({ where: { code } })) return { error: "Code already used." };
  const type = str(fd, "type") as RawMaterialType;
  const rm = await db.rawMaterial.create({
    data: {
      code,
      name: str(fd, "name"),
      type,
      metalType: type === "METAL" ? ((optStr(fd, "metalType") as "GOLD" | "SILVER" | "PLATINUM") ?? "GOLD") : null,
      purity: optStr(fd, "purity"),
      unit: str(fd, "unit") || (type === "METAL" ? "g" : type === "DIAMOND" || type === "GEMSTONE" ? "ct" : "pcs"),
      shape: optStr(fd, "shape"),
      sizeRange: optStr(fd, "sizeRange"),
      quality: optStr(fd, "quality"),
      reorderLevel: num(fd, "reorderLevel"),
      rate: num(fd, "rate"),
    },
  });
  await audit(user.id, "rawMaterial.create", "RawMaterial", rm.id, { code });
  revalidateErp(["production", "procurement", "stock"]);
  return { ok: `${rm.name} added.` };
}

export async function adjustRawStock(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("rawmaterial.manage");
  const qty = num(fd, "qty") * (str(fd, "dir") === "OUT" ? -1 : 1);
  if (!qty) return { error: "Enter a quantity." };
  try {
    await db.$transaction((tx) =>
      adjustRaw(tx, {
        rawMaterialId: str(fd, "rawMaterialId"),
        locationId: str(fd, "locationId"),
        qty,
        type: str(fd, "type") || "ADJUSTMENT",
        rate: num(fd, "rate") || undefined,
        note: optStr(fd, "note") ?? undefined,
        userId: user.id,
      }),
    );
  } catch (e) {
    return fail(e);
  }
  await audit(user.id, "rawMaterial.adjust", "RawMaterial", str(fd, "rawMaterialId"), { qty });
  revalidateErp(["production", "procurement", "stock"]);
  return { ok: "Stock updated." };
}

// ───────────────────────── Procurement (M5) ─────────────────────────

export async function createPurchaseRequest(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("procurement.manage");
  const items = rows(fd, "rawMaterialId", "description", "quantity", "unit").filter((r) => Number(r.quantity) > 0 && (r.rawMaterialId || r.description));
  if (!items.length) return { error: "Add at least one line with a quantity." };
  const raws = await db.rawMaterial.findMany({ where: { id: { in: items.map((i) => i.rawMaterialId).filter(Boolean) } } });
  const pr = await db.purchaseRequest.create({
    data: {
      prNo: await nextNumber("pr", "PR", 5),
      locationId: str(fd, "locationId"),
      requestedBy: user.name,
      reason: optStr(fd, "reason"),
      neededBy: str(fd, "neededBy") ? new Date(str(fd, "neededBy")) : null,
      items: {
        create: items.map((i) => {
          const rm = raws.find((r) => r.id === i.rawMaterialId);
          return { rawMaterialId: rm?.id ?? null, description: i.description || rm?.name || "", quantity: Number(i.quantity), unit: i.unit || rm?.unit || "pcs" };
        }),
      },
    },
  });
  const est = items.reduce((s, i) => s + Number(i.quantity) * n(raws.find((r) => r.id === i.rawMaterialId)?.rate), 0);
  const role = (await approverFor("PURCHASE_REQUEST", est)) ?? "Purchase Manager";
  await requestApproval(db, { kind: "PURCHASE_REQUEST", entity: "PurchaseRequest", entityId: pr.id, amount: r2(est), summary: `${pr.prNo}: ${items.length} line(s) requested by ${user.name}`, approverRole: role, requestedBy: user.name });
  await audit(user.id, "pr.create", "PurchaseRequest", pr.id);
  revalidateErp(["production", "procurement", "stock"]);
  return { ok: `${pr.prNo} raised and sent for approval (${role}).` };
}

export async function createPurchaseOrder(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("procurement.manage");
  const items = rows(fd, "rawMaterialId", "description", "quantity", "unit", "rate").filter((r) => Number(r.quantity) > 0);
  if (!str(fd, "supplierId")) return { error: "Choose a supplier." };
  if (!items.length) return { error: "Add at least one line." };
  const raws = await db.rawMaterial.findMany({ where: { id: { in: items.map((i) => i.rawMaterialId).filter(Boolean) } } });
  const lines = items.map((i) => {
    const rm = raws.find((r) => r.id === i.rawMaterialId);
    const q = Number(i.quantity);
    const rate = Number(i.rate) || n(rm?.rate);
    return { rawMaterialId: rm?.id ?? null, description: i.description || rm?.name || "", quantity: q, unit: i.unit || rm?.unit || "pcs", rate, amount: r2(q * rate) };
  });
  const total = r2(lines.reduce((s, l) => s + l.amount, 0));
  const role = await approverFor("PURCHASE_ORDER", total);
  const po = await db.purchaseOrder.create({
    data: {
      poNo: await nextNumber("po", "PO", 5),
      supplierId: str(fd, "supplierId"),
      locationId: str(fd, "locationId"),
      requestId: optStr(fd, "requestId"),
      expectedDate: str(fd, "expectedDate") ? new Date(str(fd, "expectedDate")) : null,
      terms: optStr(fd, "terms"),
      total,
      status: role ? "DRAFT" : "APPROVED",
      createdBy: user.name,
      items: { create: lines },
    },
  });
  if (role) await requestApproval(db, { kind: "PURCHASE_ORDER", entity: "PurchaseOrder", entityId: po.id, amount: total, summary: `${po.poNo} for ₹${total.toLocaleString("en-IN")}`, approverRole: role, requestedBy: user.name });
  if (po.requestId) await db.purchaseRequest.update({ where: { id: po.requestId }, data: { status: "ORDERED" } });
  await audit(user.id, "po.create", "PurchaseOrder", po.id, { total });
  revalidateErp(["production", "procurement", "stock"]);
  redirect(`/erp/purchase-orders/${po.id}`);
}

export async function setPOStatus(fd: FormData) {
  const user = await requireStaff("procurement.manage");
  const id = str(fd, "id");
  const status = str(fd, "status") as "SENT" | "CANCELLED";
  await db.purchaseOrder.update({ where: { id }, data: { status } });
  await audit(user.id, `po.${status.toLowerCase()}`, "PurchaseOrder", id);
  revalidateErp(["production", "procurement", "stock"]);
}

export async function createGRN(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("procurement.manage");
  const po = await db.purchaseOrder.findUnique({ where: { id: str(fd, "orderId") }, include: { items: true } });
  if (!po) return { error: "PO not found." };
  if (!["APPROVED", "SENT", "PARTIAL"].includes(po.status)) return { error: `PO is ${po.status.toLowerCase()}; it must be approved first.` };
  const lines = po.items.map((i) => ({ i, q: num(fd, `recv_${i.id}`) })).filter((x) => x.q > 0);
  if (!lines.length) return { error: "Enter the received quantity for at least one line." };
  const grn = await db.goodsReceipt.create({
    data: {
      grnNo: await nextNumber("grn", "GRN", 5),
      orderId: po.id,
      supplierId: po.supplierId,
      locationId: po.locationId,
      supplierInvoiceNo: optStr(fd, "supplierInvoiceNo"),
      createdBy: user.name,
      items: { create: lines.map(({ i, q }) => ({ poItemId: i.id, rawMaterialId: i.rawMaterialId, description: i.description, receivedQty: q, rate: i.rate })) },
    },
  });
  await audit(user.id, "grn.create", "GoodsReceipt", grn.id);
  revalidateErp(["production", "procurement", "stock"]);
  redirect(`/erp/grn/${grn.id}`);
}

/** QC on a goods receipt: accepted quantity goes into raw-material stock. */
export async function qcGRN(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("procurement.manage");
  const grn = await db.goodsReceipt.findUnique({ where: { id: str(fd, "id") }, include: { items: true, order: { include: { items: true } } } });
  if (!grn) return { error: "Not found." };
  if (grn.status !== "PENDING_QC") return { error: "QC already done." };
  try {
    await db.$transaction(async (tx) => {
      let anyAccepted = false;
      let anyRejected = false;
      for (const it of grn.items) {
        const acc = Math.min(num(fd, `acc_${it.id}`), n(it.receivedQty));
        const rej = r3(n(it.receivedQty) - acc);
        anyAccepted ||= acc > 0;
        anyRejected ||= rej > 0;
        await tx.goodsReceiptItem.update({ where: { id: it.id }, data: { acceptedQty: acc, rejectedQty: rej } });
        if (acc > 0 && it.rawMaterialId) {
          await adjustRaw(tx, { rawMaterialId: it.rawMaterialId, locationId: grn.locationId, qty: acc, type: "GRN", rate: n(it.rate), reference: grn.grnNo, userId: user.id });
        }
        if (it.poItemId) await tx.purchaseOrderItem.update({ where: { id: it.poItemId }, data: { receivedQty: { increment: acc } } });
      }
      await tx.goodsReceipt.update({ where: { id: grn.id }, data: { status: !anyAccepted ? "REJECTED" : anyRejected ? "PARTIAL" : "ACCEPTED", qcBy: user.name, qcNotes: optStr(fd, "qcNotes") } });
      if (grn.order) {
        const items = await tx.purchaseOrderItem.findMany({ where: { orderId: grn.order.id } });
        const done = items.every((i) => n(i.receivedQty) >= n(i.quantity) - 0.0005);
        await tx.purchaseOrder.update({ where: { id: grn.order.id }, data: { status: done ? "RECEIVED" : "PARTIAL" } });
      }
    });
  } catch (e) {
    return fail(e);
  }
  await audit(user.id, "grn.qc", "GoodsReceipt", grn.id);
  revalidateErp(["production", "procurement", "stock"]);
  return { ok: "QC recorded; accepted quantity added to stock." };
}

/** Books the supplier's bill for accepted GRN quantity (purchase voucher with GST input). */
export async function bookGRNBill(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("vouchers.create");
  const grn = await db.goodsReceipt.findUnique({ where: { id: str(fd, "id") }, include: { items: { include: { rawMaterial: true } } } });
  if (!grn || grn.purchaseVoucherId) return { error: "Bill already booked." };
  let id: string;
  try {
    const v = await postVoucher(
      {
        type: "PURCHASE",
        date: new Date().toISOString(),
        locationId: grn.locationId,
        accountId: grn.supplierId,
        billNo: grn.supplierInvoiceNo,
        narration: `Against ${grn.grnNo}`,
        items: grn.items
          .filter((i) => n(i.acceptedQty) > 0)
          .map((i) => ({ ...emptyLine(), description: `${i.description} (${n(i.acceptedQty)} ${i.rawMaterial?.unit ?? ""})`, purity: i.rawMaterial?.purity ?? null, hsn: i.rawMaterial?.type === "METAL" ? "7108" : "7102", netWeight: n(i.acceptedQty), grossWeight: n(i.acceptedQty), metalRate: n(i.rate) })),
        lines: [],
        settlements: [],
      },
      user.id,
    );
    id = v.id;
    await db.goodsReceipt.update({ where: { id: grn.id }, data: { purchaseVoucherId: v.id } });
  } catch (e) {
    return fail(e);
  }
  revalidateErp(["production", "procurement", "stock"]);
  redirect(`/erp/vouchers/${id}`);
}

// ───────────────────────── Production (M3) & job work (M6) ─────────────────────────

export async function createJobCard(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("production.manage");
  const qty = Math.round(num(fd, "quantity"));
  if (!str(fd, "karigarId") || qty < 1) return { error: "Choose a karigar and quantity." };
  const purity = str(fd, "purity") || "18K";
  const job = await db.jobCard.create({
    data: {
      jobNo: await nextNumber("job", "JC", 5),
      salesOrderId: optStr(fd, "salesOrderId"),
      designId: optStr(fd, "designId"),
      productId: optStr(fd, "productId"),
      karigarId: str(fd, "karigarId"),
      locationId: str(fd, "locationId"),
      quantity: qty,
      purity,
      touch: num(fd, "touch") || TOUCH[purity] || 75,
      targetNetWt: num(fd, "targetNetWt"),
      targetDiaCts: num(fd, "targetDiaCts"),
      allowedLossPct: num(fd, "allowedLossPct") || 2,
      labourRate: num(fd, "labourRate"),
      dueDate: str(fd, "dueDate") ? new Date(str(fd, "dueDate")) : null,
      priority: str(fd, "priority") || "NORMAL",
      instructions: optStr(fd, "instructions"),
      createdBy: user.name,
    },
  });
  if (job.salesOrderId) await db.salesOrder.update({ where: { id: job.salesOrderId }, data: { status: "IN_PRODUCTION" } });
  await audit(user.id, "job.create", "JobCard", job.id);
  revalidateErp(["production", "procurement", "stock"]);
  redirect(`/erp/job-cards/${job.id}`);
}

/** Issues (or takes back) raw material for a job: posts an Issue/Receive job-work voucher. */
export async function jobMaterial(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("production.manage");
  const job = await db.jobCard.findUnique({ where: { id: str(fd, "jobCardId") } });
  const rm = await db.rawMaterial.findUnique({ where: { id: str(fd, "rawMaterialId") } });
  const qty = num(fd, "qty");
  const direction = str(fd, "direction") === "RETURN" ? "RETURN" : "ISSUE";
  if (!job || !rm || qty <= 0) return { error: "Choose material and quantity." };
  const touch = rm.type === "METAL" ? TOUCH[rm.purity ?? ""] ?? n(job.touch) : 0;
  try {
    const line = { ...emptyLine(), rawMaterialId: rm.id, description: rm.name, purity: rm.purity, touch, ...(rm.unit === "ct" ? { diamondCts: qty } : rm.unit === "pcs" ? { pcs: qty } : { grossWeight: qty, netWeight: qty }) };
    const v = await postVoucher(
      { type: direction === "ISSUE" ? "ISSUE" : "RECEIVE", purpose: "JOB_WORK", date: new Date().toISOString(), locationId: job.locationId, accountId: job.karigarId, narration: `${job.jobNo} material ${direction.toLowerCase()}`, items: [line], lines: [], settlements: [] },
      user.id,
    );
    await db.jobMaterial.create({ data: { jobCardId: job.id, rawMaterialId: rm.id, direction, quantity: qty, fineWeight: rm.type === "METAL" ? r3((qty * touch) / 100) : 0, voucherId: v.id } });
    if (job.status === "PLANNED" && direction === "ISSUE") await db.jobCard.update({ where: { id: job.id }, data: { status: "MATERIAL_ISSUED" } });
  } catch (e) {
    return fail(e);
  }
  revalidateErp(["production", "procurement", "stock"]);
  return { ok: `${rm.name} ${direction === "ISSUE" ? "issued to" : "returned by"} karigar.` };
}

export async function setJobStatus(fd: FormData) {
  const user = await requireStaff("production.manage");
  const id = str(fd, "id");
  const status = str(fd, "status") as "IN_PROCESS" | "COMPLETED" | "CANCELLED";
  await db.jobCard.update({ where: { id }, data: { status } });
  await audit(user.id, `job.${status.toLowerCase()}`, "JobCard", id);
  revalidateErp(["production", "procurement", "stock"]);
}

/** Finished goods back from the karigar: credits fine + labour, opens an HO inward batch. */
export async function receiveJobGoods(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("production.manage");
  const job = await db.jobCard.findUnique({ where: { id: str(fd, "jobCardId") }, include: { product: { include: { variants: true } }, receipts: true, materials: true } });
  if (!job) return { error: "Job not found." };
  const pcs = Math.round(num(fd, "pcs"));
  const gross = num(fd, "grossWeight");
  const net = num(fd, "netWeight") || gross;
  const dia = num(fd, "diamondCts");
  const variantId = str(fd, "variantId") || job.product?.variants[0]?.id;
  if (pcs < 1 || gross <= 0) return { error: "Enter pieces and weight received." };
  if (!variantId) return { error: "Link the job to a product SKU so pieces can be tagged." };
  const already = job.receipts.reduce((s, r) => s + r.pcs, 0);
  if (already + pcs > job.quantity) return { error: `Only ${job.quantity - already} piece(s) pending on this job.` };
  const fine = r3((net * n(job.touch)) / 100);
  const labour = r2(net * n(job.labourRate));
  const issuedFine = job.materials.reduce((s, m) => s + (m.direction === "ISSUE" ? 1 : -1) * n(m.fineWeight), 0);
  const recdFine = job.receipts.reduce((s, r) => s + n(r.fineWeight), 0) + fine;
  const last = already + pcs === job.quantity;
  const loss = last ? Math.max(0, r3(issuedFine - recdFine)) : 0;
  try {
    const v = await postVoucher(
      {
        type: "RECEIVE",
        purpose: "JOB_WORK",
        date: new Date().toISOString(),
        locationId: job.locationId,
        accountId: job.karigarId,
        narration: `${job.jobNo}: ${pcs} pc finished goods received`,
        items: [{ ...emptyLine(), description: `${job.product?.name ?? "Finished goods"} (${pcs} pc)`, purity: job.purity, pcs, grossWeight: gross, netWeight: net, touch: n(job.touch), diamondCts: dia, labourRate: n(job.labourRate), labourOn: "WT" }],
        lines: [],
        settlements: [],
      },
      user.id,
    );
    await db.$transaction(async (tx) => {
      await tx.jobReceipt.create({ data: { jobCardId: job.id, pcs, grossWeight: gross, netWeight: net, diamondCts: dia, fineWeight: fine, lossWeight: loss, labourAmount: labour, voucherId: v.id } });
      await tx.inward.create({
        data: {
          inwardNo: await nextNumber("inward", "IN", 5, tx),
          source: "JOB_WORK",
          jobCardId: job.id,
          supplierId: job.karigarId,
          locationId: job.locationId,
          createdBy: user.name,
          notes: `${job.jobNo} receipt`,
          items: { create: Array.from({ length: pcs }, () => ({ variantId, grossWeight: r3(gross / pcs), netWeight: r3(net / pcs), diamondCts: r3(dia / pcs), costPrice: null })) },
        },
      });
      await tx.jobCard.update({ where: { id: job.id }, data: { status: last ? "RECEIVED" : "IN_PROCESS" } });
    });
  } catch (e) {
    return fail(e);
  }
  revalidateErp(["production", "procurement", "stock"]);
  const allowed = (issuedFine * n(job.allowedLossPct)) / 100;
  return { ok: `Received ${pcs} pc (fine ${fine} g, labour ₹${labour}). Sent to HO inward for QC.${loss > allowed ? ` Loss ${loss} g exceeds the ${job.allowedLossPct}% allowance; it stays on the karigar's metal account.` : ""}` };
}

// ───────────────────────── HO inward (M7) ─────────────────────────

/** Taging → Arrival: untagged goods arriving at HO from any source. */
export async function createArrival(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("inward.manage");
  const variantId = str(fd, "variantId");
  const pcs = Math.round(num(fd, "pcs"));
  if (!variantId || pcs < 1) return { error: "Choose SKU and pieces." };
  const gross = num(fd, "grossWeight");
  const inward = await db.inward.create({
    data: {
      inwardNo: await nextNumber("inward", "IN", 5),
      source: str(fd, "source") || "PURCHASE",
      supplierId: optStr(fd, "supplierId"),
      locationId: str(fd, "locationId"),
      createdBy: user.name,
      notes: optStr(fd, "notes"),
      items: { create: Array.from({ length: pcs }, () => ({ variantId, grossWeight: gross, netWeight: num(fd, "netWeight") || gross, diamondCts: num(fd, "diamondCts"), costPrice: num(fd, "costPrice") || null })) },
    },
  });
  await audit(user.id, "inward.create", "Inward", inward.id);
  revalidateErp(["production", "procurement", "stock"]);
  redirect(`/erp/inward/${inward.id}`);
}

export async function inwardStep(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("inward.manage");
  const inward = await db.inward.findUnique({ where: { id: str(fd, "id") }, include: { items: true } });
  if (!inward) return { error: "Not found." };
  const step = str(fd, "step");
  const passed = inward.items.filter((i) => i.qcStatus === "PASS");
  try {
    if (step === "QC" && inward.stage === "QC") {
      for (const i of inward.items) {
        const s = str(fd, `qc_${i.id}`) || "PASS";
        await db.inwardItem.update({ where: { id: i.id }, data: { qcStatus: s, qcRemarks: optStr(fd, `rm_${i.id}`), grossWeight: num(fd, `gw_${i.id}`) || i.grossWeight } });
      }
      const anyPass = inward.items.some((i) => (str(fd, `qc_${i.id}`) || "PASS") === "PASS");
      await db.inward.update({ where: { id: inward.id }, data: { stage: anyPass ? "HALLMARKING" : "COMPLETED", notes: anyPass ? inward.notes : `${inward.notes ?? ""} · all pieces failed QC, returned to source` } });
    } else if (step === "HALLMARKING" && inward.stage === "HALLMARKING") {
      for (const i of passed) {
        const huid = str(fd, `huid_${i.id}`).toUpperCase();
        if (huid && !/^[A-Z0-9]{6}$/.test(huid)) throw new ErpError(`HUID must be 6 letters/digits (${huid}).`);
        await db.inwardItem.update({ where: { id: i.id }, data: { huid: huid || null, hallmarkCentre: optStr(fd, "centre") } });
      }
      await db.inward.update({ where: { id: inward.id }, data: { stage: "CERTIFICATION" } });
    } else if (step === "CERTIFICATION" && inward.stage === "CERTIFICATION") {
      for (const i of passed) await db.inwardItem.update({ where: { id: i.id }, data: { certLab: optStr(fd, `lab_${i.id}`) ?? optStr(fd, "lab"), certificateNo: optStr(fd, `cert_${i.id}`) } });
      await db.inward.update({ where: { id: inward.id }, data: { stage: "TAGGING" } });
    } else if (step === "TAGGING" && inward.stage === "TAGGING") {
      const locationId = str(fd, "locationId") || inward.locationId;
      await db.$transaction(async (tx) => {
        for (const i of passed) {
          const tagNumber = await nextNumber("tag", "TG", 7, tx);
          const item = await tx.inventoryItem.create({
            data: {
              tagNumber,
              variantId: i.variantId,
              locationId,
              grossWeight: i.grossWeight,
              netWeight: i.netWeight,
              diamondCts: i.diamondCts,
              stoneCts: i.stoneCts,
              huid: i.huid,
              certificateNo: i.certificateNo,
              certLab: i.certLab,
              costPrice: num(fd, `cost_${i.id}`) || i.costPrice,
              mrp: num(fd, `mrp_${i.id}`) || null,
              supplierId: inward.supplierId,
              owned: inward.source !== "CONSIGNMENT",
            },
          });
          await tx.stockMovement.create({ data: { itemId: item.id, type: "RECEIPT", toLocationId: locationId, statusAfter: "IN_STOCK", reference: inward.inwardNo, userId: user.id } });
          await tx.inwardItem.update({ where: { id: i.id }, data: { inventoryItemId: item.id } });
        }
        await tx.inward.update({ where: { id: inward.id }, data: { stage: "COMPLETED" } });
        if (inward.jobCardId) {
          const job = await tx.jobCard.findUnique({ where: { id: inward.jobCardId }, include: { receipts: true } });
          if (job && job.receipts.reduce((s, r) => s + r.pcs, 0) >= job.quantity) await tx.jobCard.update({ where: { id: job.id }, data: { status: "COMPLETED" } });
        }
      });
    } else {
      return { error: "This step is already done." };
    }
  } catch (e) {
    return fail(e);
  }
  await audit(user.id, `inward.${step.toLowerCase()}`, "Inward", inward.id);
  revalidateErp(["production", "procurement", "stock"]);
  return { ok: step === "TAGGING" ? `${passed.length} piece(s) tagged into stock.` : "Saved; moved to the next stage." };
}
