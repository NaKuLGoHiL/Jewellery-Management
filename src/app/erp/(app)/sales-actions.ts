"use server";

import { revalidateErp } from "@/lib/revalidate";
import { redirect } from "next/navigation";
import type { ExchangeKind, SalesOrderType } from "@prisma/client";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { ErpError, TOUCH, approverFor, company, n, r2, r3, requestApproval, sys } from "@/lib/erp";
import { StockError } from "@/lib/inventory";
import { currentRates } from "@/lib/pricing";
import { lineForTag } from "@/lib/tag-line";
import { audit, nextNumber, num, optStr, saveUpload, str } from "@/lib/util";
import { postVoucher } from "@/lib/voucher-engine";
import { emptyLine } from "@/lib/voucher-calc";
import type { ActionState } from "@/components/action-form";

const fail = (e: unknown): ActionState => {
  if (e instanceof ErpError || e instanceof StockError) return { error: e.message };
  throw e;
};
const rows = (fd: FormData, ...keys: string[]) => {
  const cols = keys.map((k) => fd.getAll(`${k}[]`).map(String));
  return cols[0].map((_, i) => Object.fromEntries(keys.map((k, j) => [k, (cols[j][i] ?? "").trim()])));
};
const today = () => new Date().toISOString();

/** Receipt voucher crediting a party (advance, repair charge, etc.). */
async function receipt(userId: string, o: { accountId: string; amount: number; cashAccountId: string; locationId?: string | null; narration: string; salesOrderId?: string | null; extra?: { accountId: string; amount: number }[] }) {
  return postVoucher(
    {
      type: "RECEIPT",
      date: today(),
      locationId: o.locationId,
      cashAccountId: o.cashAccountId,
      narration: o.narration,
      salesOrderId: o.salesOrderId,
      items: [],
      lines: [{ side: "Cr", accountId: o.accountId, amount: o.amount, narration: o.narration }, ...(o.extra ?? []).map((x) => ({ side: "Cr" as const, accountId: x.accountId, amount: x.amount }))],
      settlements: [],
    },
    userId,
  );
}

// ───────────────────────── Sales orders (M9) ─────────────────────────

export async function createSalesOrder(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("salesorders.manage");
  const accountId = str(fd, "accountId");
  if (!accountId) return { error: "Choose the customer." };
  const lines = rows(fd, "description", "productId", "purity", "size", "pcs", "grossWeight", "netWeight", "diamondCts", "rate", "labour", "diaRate", "remarks").filter((l) => l.description);
  if (!lines.length) return { error: "Add at least one item." };
  const type = (str(fd, "type") || "RETAIL") as SalesOrderType;
  if (type === "CORPORATE" && !str(fd, "poReference")) return { error: "Corporate orders need the customer's PO number." };
  const rates = await currentRates();
  const rateFixed = fd.getAll("rateFixed").includes("on");
  const items = lines.map((l) => {
    const pcs = Math.max(1, Math.round(Number(l.pcs) || 1));
    const net = Number(l.netWeight) || Number(l.grossWeight) || 0;
    const rate = Number(l.rate) || rates.get(`GOLD|${l.purity}`) || 0;
    const labour = Number(l.labour) || 0;
    const dia = Number(l.diamondCts) || 0;
    return {
      description: l.description,
      productId: l.productId || null,
      purity: l.purity || "22K",
      size: l.size || null,
      pcs,
      grossWeight: Number(l.grossWeight) || net,
      netWeight: net,
      diamondCts: dia,
      rate,
      labour,
      estValue: r2(pcs * net * (rate + labour) + dia * (Number(l.diaRate) || 0)),
      remarks: l.remarks || null,
    };
  });
  const estimate = r2(items.reduce((s, i) => s + i.estValue, 0) * 1.03);
  const advance = num(fd, "advance");
  const locationId = str(fd, "locationId") || user.locationId!;
  let id: string;
  try {
    const so = await db.salesOrder.create({
      data: {
        orderNo: await nextNumber("salesorder", type === "CORPORATE" ? "CO" : type === "HNI" ? "HO" : "SO", 5),
        type,
        accountId,
        locationId,
        deliveryDate: str(fd, "deliveryDate") ? new Date(str(fd, "deliveryDate")) : null,
        rateFixed,
        fixedRate: rateFixed ? num(fd, "fixedRate") || items[0].rate : null,
        estimate,
        poReference: optStr(fd, "poReference"),
        notes: optStr(fd, "notes"),
        createdBy: user.name,
        items: { create: items },
      },
    });
    id = so.id;
    if (advance > 0) {
      const cash = str(fd, "cashAccountId");
      if (!cash) throw new ErpError("Choose how the advance was received.");
      await receipt(user.id, { accountId, amount: advance, cashAccountId: cash, locationId, narration: `Advance against ${so.orderNo}`, salesOrderId: so.id });
      await db.salesOrder.update({ where: { id: so.id }, data: { advance } });
    }
    await audit(user.id, "salesorder.create", "SalesOrder", so.id, { estimate, advance });
  } catch (e) {
    return fail(e);
  }
  revalidateErp(["sales", "repairs", "stock", "accounts", "vouchers"]);
  redirect(`/erp/sales-orders/${id}`);
}

export async function addAdvance(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("salesorders.manage");
  const so = await db.salesOrder.findUnique({ where: { id: str(fd, "id") } });
  const amount = num(fd, "amount");
  if (!so || amount <= 0) return { error: "Enter an amount." };
  try {
    await receipt(user.id, { accountId: so.accountId, amount, cashAccountId: str(fd, "cashAccountId"), locationId: so.locationId, narration: `Advance against ${so.orderNo}`, salesOrderId: so.id });
    await db.salesOrder.update({ where: { id: so.id }, data: { advance: { increment: amount } } });
  } catch (e) {
    return fail(e);
  }
  revalidateErp(["sales", "repairs", "stock", "accounts", "vouchers"]);
  return { ok: `Advance of ₹${amount} received.` };
}

/** Reserves a specific tagged piece against an order line. */
export async function allocateTag(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("salesorders.manage");
  const line = await db.salesOrderItem.findUnique({ where: { id: str(fd, "lineId") }, include: { order: true } });
  const tag = str(fd, "tag").toUpperCase();
  const item = await db.inventoryItem.findUnique({ where: { tagNumber: tag } });
  if (!line || !item) return { error: `Tag ${tag} not found.` };
  if (item.status !== "IN_STOCK") return { error: `Tag ${tag} is ${item.status.toLowerCase().replace("_", " ")}.` };
  await db.$transaction(async (tx) => {
    if (line.inventoryItemId) await tx.inventoryItem.update({ where: { id: line.inventoryItemId }, data: { status: "IN_STOCK" } });
    await tx.inventoryItem.update({ where: { id: item.id }, data: { status: "RESERVED" } });
    await tx.stockMovement.create({ data: { itemId: item.id, type: "RESERVE", statusAfter: "RESERVED", reference: line.order.orderNo, userId: user.id } });
    await tx.salesOrderItem.update({ where: { id: line.id }, data: { inventoryItemId: item.id, grossWeight: item.grossWeight, netWeight: item.netWeight, diamondCts: item.diamondCts } });
  });
  const all = await db.salesOrderItem.findMany({ where: { orderId: line.orderId } });
  if (all.every((i) => i.inventoryItemId) && line.order.status !== "DELIVERED") await db.salesOrder.update({ where: { id: line.orderId }, data: { status: "READY" } });
  revalidateErp(["sales", "repairs", "stock", "accounts", "vouchers"]);
  return { ok: `${tag} reserved for ${line.order.orderNo}.` };
}

export async function setSalesOrderStatus(fd: FormData) {
  const user = await requireStaff("salesorders.manage");
  const id = str(fd, "id");
  const status = str(fd, "status") as "READY" | "CANCELLED" | "CONFIRMED";
  const so = await db.salesOrder.update({ where: { id }, data: { status }, include: { items: true } });
  if (status === "CANCELLED") {
    // release reserved pieces; the advance stays on the customer's account (refund via Refunds)
    const ids = so.items.map((i) => i.inventoryItemId).filter(Boolean) as string[];
    await db.inventoryItem.updateMany({ where: { id: { in: ids }, status: "RESERVED" }, data: { status: "IN_STOCK" } });
  }
  await audit(user.id, `salesorder.${status.toLowerCase()}`, "SalesOrder", id);
  revalidateErp(["sales", "repairs", "stock", "accounts", "vouchers"]);
}

// ───────────────────────── Repairs (M11) ─────────────────────────

type LogEntry = { at: string; by: string; status: string; note?: string };

export async function createRepair(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("repairs.manage");
  let accountId = str(fd, "accountId");
  if (!accountId) {
    const name = str(fd, "customerName");
    const mobile = str(fd, "mobile");
    if (!name || !mobile) return { error: "Choose a customer or enter name and mobile." };
    const existing = await db.account.findFirst({ where: { mobile } });
    if (existing) accountId = existing.id;
    else {
      const grp = await db.accountGroup.findFirst({ where: { name: "Sundry Debtors" } });
      if (!grp) return { error: "Sundry Debtors group missing." };
      accountId = (await db.account.create({ data: { name: `${name} (${mobile})`, printName: name, mobile, groupId: grp.id, kind: "CUSTOMER", segment: "RETAIL" } })).id;
    }
  }
  const tag = str(fd, "ourTag").toUpperCase();
  if (tag && !(await db.inventoryItem.findUnique({ where: { tagNumber: tag } }))) return { error: `Tag ${tag} is not one of ours; leave it blank for outside jewellery.` };
  const photo = fd.get("photo");
  const photoUrl = photo instanceof File && photo.size ? (await saveUpload(photo, "repairs"))?.url ?? null : null;
  const r = await db.repair.create({
    data: {
      repairNo: await nextNumber("repair", "RP", 5),
      accountId,
      locationId: str(fd, "locationId") || user.locationId!,
      itemName: str(fd, "itemName"),
      description: str(fd, "description"),
      purity: optStr(fd, "purity"),
      grossWeightIn: num(fd, "grossWeightIn"),
      netWeightIn: num(fd, "netWeightIn") || null,
      ourTag: tag || null,
      estimate: num(fd, "estimate"),
      promisedDate: str(fd, "promisedDate") ? new Date(str(fd, "promisedDate")) : null,
      photoUrl,
      log: [{ at: today(), by: user.name, status: "RECEIVED", note: `Gross in ${num(fd, "grossWeightIn")} g` }] satisfies LogEntry[],
      createdBy: user.name,
    },
  });
  await audit(user.id, "repair.create", "Repair", r.id);
  revalidateErp(["sales", "repairs", "stock", "accounts", "vouchers"]);
  redirect(`/erp/repairs/${r.id}`);
}

export async function repairStep(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("repairs.manage");
  const r = await db.repair.findUnique({ where: { id: str(fd, "id") } });
  if (!r) return { error: "Not found." };
  const status = str(fd, "status");
  const log = (r.log as LogEntry[]) ?? [];
  const entry: LogEntry = { at: today(), by: user.name, status, note: optStr(fd, "note") ?? undefined };
  try {
    if (status === "SENT_TO_KARIGAR") {
      if (!str(fd, "karigarName")) return { error: "Who is it going to?" };
      await db.repair.update({ where: { id: r.id }, data: { status, karigarName: str(fd, "karigarName"), log: [...log, { ...entry, note: `To ${str(fd, "karigarName")}` }] } });
    } else if (status === "READY") {
      const out = num(fd, "grossWeightOut");
      if (!out) return { error: "Enter the weight after repair." };
      const diff = r3(out - n(r.grossWeightIn));
      await db.repair.update({ where: { id: r.id }, data: { status, grossWeightOut: out, charge: num(fd, "charge") || r.estimate, log: [...log, { ...entry, note: `Gross out ${out} g (${diff >= 0 ? "+" : ""}${diff} g)` }] } });
    } else if (status === "DELIVERED") {
      const co = await company();
      const charge = n(r.charge ?? r.estimate);
      let voucherId: string | null = null;
      if (charge > 0) {
        // Repair is a service: SAC 9987, GST at repairGstPct (default 18%)
        const gstPct = n(co.repairGstPct);
        const tax = r2((charge * gstPct) / 100);
        const cash = str(fd, "cashAccountId");
        const income = await sys(db, "REPAIR_INCOME");
        const v = cash
          ? await postVoucher({ type: "RECEIPT", date: today(), locationId: r.locationId, cashAccountId: cash, narration: `Repair ${r.repairNo} (SAC 9987)`, items: [], settlements: [], lines: [{ side: "Cr", accountId: income, amount: charge }, { side: "Cr", accountId: await sys(db, "CGST_OUT"), amount: r2(tax / 2) }, { side: "Cr", accountId: await sys(db, "SGST_OUT"), amount: r2(tax / 2) }] }, user.id)
          : await postVoucher({ type: "JOURNAL", date: today(), locationId: r.locationId, narration: `Repair ${r.repairNo} on account`, items: [], settlements: [], lines: [{ side: "Dr", accountId: r.accountId, amount: r2(charge + tax) }, { side: "Cr", accountId: income, amount: charge }, { side: "Cr", accountId: await sys(db, "CGST_OUT"), amount: r2(tax / 2) }, { side: "Cr", accountId: await sys(db, "SGST_OUT"), amount: r2(tax / 2) }] }, user.id);
        voucherId = v.id;
      }
      await db.repair.update({ where: { id: r.id }, data: { status, voucherId, deliveredAt: new Date(), log: [...log, { ...entry, note: charge ? `Billed ₹${charge} + GST` : "No charge" }] } });
    } else if (status === "CANCELLED") {
      await db.repair.update({ where: { id: r.id }, data: { status, log: [...log, entry] } });
    } else return { error: "Unknown step." };
  } catch (e) {
    return fail(e);
  }
  await audit(user.id, `repair.${status.toLowerCase()}`, "Repair", r.id);
  revalidateErp(["sales", "repairs", "stock", "accounts", "vouchers"]);
  return { ok: "Updated." };
}

// ───────────────────────── Lifetime exchange / buyback (M12) ─────────────────────────

export async function createExchange(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("exchange.manage");
  const kind = str(fd, "kind") as ExchangeKind;
  const accountId = str(fd, "accountId");
  if (!accountId) return { error: "Choose the customer." };
  const co = await company();
  const tag = str(fd, "originalTag").toUpperCase();
  let purity = str(fd, "purity") || "22K";
  let gross = num(fd, "grossWeight");
  let net = num(fd, "netWeight");
  let dia = num(fd, "diamondCts");
  let diaValue = num(fd, "diamondValue");
  if (kind !== "OUTSIDE_GOLD") {
    if (!tag) return { error: "Own-jewellery exchange needs the original tag / invoice tag number." };
    const own = await db.inventoryItem.findUnique({ where: { tagNumber: tag }, include: { variant: { include: { product: true, stones: true } } } });
    if (!own) return { error: `Tag ${tag} was not sold by us; use "Outside gold".` };
    if (own.status !== "SOLD") return { error: `Tag ${tag} is ${own.status.toLowerCase()} — only sold pieces can come back.` };
    purity = own.variant.product.purity;
    gross ||= n(own.grossWeight);
    net ||= n(own.netWeight);
    dia ||= n(own.diamondCts);
    if (!diaValue) diaValue = own.variant.stones.filter((s) => s.type === "DIAMOND").reduce((s, x) => s + n(x.caratWeight) * n(x.ratePerCarat), 0);
  }
  if (!net) return { error: "Enter the net (metal) weight." };
  const touch = num(fd, "touch") || TOUCH[purity] || 91.6;
  const rates = await currentRates();
  const rate24 = num(fd, "metalRate") || rates.get("GOLD|24K") || 0;
  const fine = r3((net * touch) / 100);
  const metalValue = r2((fine * rate24) / 0.999);
  const metalPct = num(fd, "metalPct") || (kind === "OWN_EXCHANGE" ? n(co.exchangeGoldPct) : kind === "OWN_BUYBACK" ? n(co.buybackGoldPct) : 100);
  const diamondPct = kind === "OWN_EXCHANGE" ? n(co.exchangeDiamondPct) : kind === "OWN_BUYBACK" ? n(co.buybackDiamondPct) : 0;
  const finalValue = Math.round((metalValue * metalPct) / 100 + (diaValue * diamondPct) / 100);
  const locationId = str(fd, "locationId") || user.locationId!;
  let id: string;
  try {
    const no = await nextNumber("exchange", "EX", 5);
    const v = await postVoucher(
      { type: "JOURNAL", date: today(), locationId, narration: `${no} ${kind.replace("_", " ").toLowerCase()}: ${fine} g fine${dia ? `, ${dia} ct` : ""}`, items: [], settlements: [], lines: [{ side: "Dr", accountId: await sys(db, "OLD_GOLD"), amount: finalValue }, { side: "Cr", accountId, amount: finalValue }] },
      user.id,
    );
    const ex = await db.exchange.create({
      data: { exchangeNo: no, kind, accountId, locationId, originalTag: tag || null, description: str(fd, "description") || `${purity} ornament`, purity, grossWeight: gross || net, netWeight: net, touch, fineWeight: fine, diamondCts: dia, metalRate: rate24, metalValue, diamondValue: diaValue, metalPct, diamondPct, finalValue, voucherId: v.id, createdBy: user.name },
    });
    id = ex.id;
    if (tag) await db.inventoryItem.update({ where: { tagNumber: tag }, data: { status: "RETURNED", remarks: `Came back via ${no}` } });
    await audit(user.id, "exchange.create", "Exchange", ex.id, { finalValue });
  } catch (e) {
    return fail(e);
  }
  revalidateErp(["sales", "repairs", "stock", "accounts", "vouchers"]);
  redirect(`/erp/exchange?done=${id}`);
}

/** Buyback: pay the customer out (exchange is instead adjusted against a new sale). */
export async function payExchange(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("exchange.manage");
  const ex = await db.exchange.findUnique({ where: { id: str(fd, "id") } });
  if (!ex || ex.status !== "VALUED") return { error: "Already settled." };
  try {
    await postVoucher({ type: "PAYMENT", date: today(), locationId: ex.locationId, cashAccountId: str(fd, "cashAccountId"), narration: `Buyback payout ${ex.exchangeNo}`, items: [], settlements: [], lines: [{ side: "Dr", accountId: ex.accountId, amount: n(ex.finalValue) }] }, user.id);
    await db.exchange.update({ where: { id: ex.id }, data: { status: "PAID" } });
  } catch (e) {
    return fail(e);
  }
  revalidateErp(["sales", "repairs", "stock", "accounts", "vouchers"]);
  return { ok: "Paid out." };
}

export async function markExchangeAdjusted(fd: FormData) {
  await requireStaff("exchange.manage");
  await db.exchange.update({ where: { id: str(fd, "id") }, data: { status: "ADJUSTED" } });
  revalidateErp(["sales", "repairs", "stock", "accounts", "vouchers"]);
}

// ───────────────────────── Refunds (M13) ─────────────────────────

export async function requestRefund(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("refunds.request");
  const amount = num(fd, "amount");
  const sourceRef = str(fd, "sourceRef");
  if (amount <= 0 || !sourceRef || !str(fd, "reason")) return { error: "Source bill / order, amount and reason are required." };
  const v = await db.voucher.findUnique({ where: { number: sourceRef } });
  const o = v ? null : await db.order.findUnique({ where: { orderNumber: sourceRef } });
  if (!v && !o) return { error: `${sourceRef} is neither a voucher number nor an online order number.` };
  const max = n(v?.total ?? o?.total);
  if (amount > max) return { error: `Refund exceeds the bill value (₹${max}).` };
  const accountId = optStr(fd, "accountId") ?? v?.accountId ?? null;
  const ref = await db.$transaction(async (tx) => {
    const r = await tx.refund.create({ data: { refundNo: await nextNumber("refund", "RF", 5, tx), accountId, sourceRef, amount, reason: str(fd, "reason"), mode: str(fd, "mode") || "BANK", requestedBy: user.name } });
    const role = (await approverFor("REFUND", amount, tx)) ?? "Store Manager";
    await requestApproval(tx, { kind: "REFUND", entity: "Refund", entityId: r.id, amount, summary: `${r.refundNo}: ₹${amount} against ${sourceRef} — ${r.reason}`, approverRole: role, requestedBy: user.name });
    return r;
  });
  await audit(user.id, "refund.request", "Refund", ref.id, { amount });
  revalidateErp(["sales", "repairs", "stock", "accounts", "vouchers"]);
  return { ok: `${ref.refundNo} sent for approval.` };
}

export async function payRefund(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("refunds.approve");
  const r = await db.refund.findUnique({ where: { id: str(fd, "id") } });
  if (!r || r.status !== "APPROVED") return { error: "Only approved refunds can be paid." };
  try {
    const party = r.accountId ?? (await sys(db, "ONLINE_SALES"));
    const v =
      r.mode === "CREDIT_NOTE"
        ? await postVoucher({ type: "CREDIT_NOTE", date: today(), narration: `${r.refundNo} against ${r.sourceRef}`, items: [], settlements: [], lines: [{ side: "Dr", accountId: await sys(db, "SALES_RETURN"), amount: n(r.amount) }, { side: "Cr", accountId: party, amount: n(r.amount) }] }, user.id)
        : await postVoucher({ type: "PAYMENT", date: today(), cashAccountId: str(fd, "cashAccountId"), narration: `${r.refundNo} (${r.mode}) against ${r.sourceRef}`, items: [], settlements: [], lines: [{ side: "Dr", accountId: party, amount: n(r.amount) }] }, user.id);
    await db.refund.update({ where: { id: r.id }, data: { status: "PAID", paymentVoucherId: v.id } });
    const o = await db.order.findUnique({ where: { orderNumber: r.sourceRef } });
    if (o) {
      await db.order.update({ where: { id: o.id }, data: { paymentStatus: "REFUNDED" } });
      await db.orderEvent.create({ data: { orderId: o.id, status: o.status, note: `Refund ${r.refundNo} ₹${n(r.amount)} paid (${r.mode})` } }).catch(() => null);
    }
  } catch (e) {
    return fail(e);
  }
  await audit(user.id, "refund.pay", "Refund", r.id);
  revalidateErp(["sales", "repairs", "stock", "accounts", "vouchers"]);
  return { ok: "Refund paid." };
}

// ───────────────────────── Consignment / approval (M14) ─────────────────────────

/** Returns a piece that went out on approval / consignment (closes the memo line). */
export async function consignmentReturn(fd: FormData) {
  const user = await requireStaff("consignment.manage");
  const memo = await db.voucher.findUnique({ where: { id: str(fd, "voucherId") } });
  const item = await db.inventoryItem.findUnique({ where: { id: str(fd, "itemId") } });
  if (!memo || !item) return;
  await postVoucher({ type: "RECEIVE", purpose: "APPROVAL", date: today(), locationId: memo.locationId, accountId: memo.accountId, refVoucherId: memo.id, narration: `Return against ${memo.number}`, items: [{ ...emptyLine(), itemId: item.id, tagNumber: item.tagNumber, description: item.tagNumber, grossWeight: n(item.grossWeight), netWeight: n(item.netWeight) }], lines: [], settlements: [] }, user.id);
  revalidateErp(["sales", "repairs", "stock", "accounts", "vouchers"]);
}

/** The approval customer / dealer keeps the piece: bill it at today's rate on their account. */
export async function consignmentSell(fd: FormData) {
  const user = await requireStaff("consignment.manage");
  const memo = await db.voucher.findUnique({ where: { id: str(fd, "voucherId") } });
  const item = await db.inventoryItem.findUnique({ where: { id: str(fd, "itemId") } });
  if (!memo || !item) return;
  const t = await lineForTag(item.tagNumber);
  if (!t) return;
  const v = await postVoucher({ type: "SALE", date: today(), locationId: memo.locationId, accountId: memo.accountId, partyName: memo.partyName, refVoucherId: memo.id, narration: `Sold from approval ${memo.number}`, items: [t.line], lines: [], settlements: [] }, user.id);
  revalidateErp(["sales", "repairs", "stock", "accounts", "vouchers"]);
  redirect(`/erp/vouchers/${v.id}`);
}

/** Consignment-in goods (not owned): send back to the consignor. */
export async function consignorReturn(fd: FormData) {
  const user = await requireStaff("consignment.manage");
  const item = await db.inventoryItem.findUnique({ where: { id: str(fd, "itemId") } });
  if (!item || item.owned) return;
  await postVoucher({ type: "ISSUE", purpose: "CONSIGNMENT", date: today(), locationId: item.locationId, accountId: item.supplierId, narration: `Consignment return ${item.tagNumber}`, items: [{ ...emptyLine(), itemId: item.id, tagNumber: item.tagNumber, description: item.tagNumber, grossWeight: n(item.grossWeight), netWeight: n(item.netWeight) }], lines: [], settlements: [] }, user.id);
  revalidateErp(["sales", "repairs", "stock", "accounts", "vouchers"]);
}

/** Consignment-in goods we decide to keep: book the purchase and take ownership. */
export async function consignorPurchase(fd: FormData) {
  const user = await requireStaff("consignment.manage");
  const item = await db.inventoryItem.findUnique({ where: { id: str(fd, "itemId") }, include: { variant: { include: { product: true } } } });
  if (!item || item.owned || !item.supplierId) return;
  const cost = num(fd, "cost") || n(item.costPrice);
  const v = await postVoucher({ type: "PURCHASE", date: today(), locationId: item.locationId, accountId: item.supplierId, narration: `Consignment converted to purchase: ${item.tagNumber}`, items: [{ ...emptyLine(), description: `${item.variant.product.name} · ${item.tagNumber}`, purity: item.variant.product.purity, otherCharges: cost }], lines: [], settlements: [] }, user.id);
  await db.inventoryItem.update({ where: { id: item.id }, data: { owned: true, costPrice: cost } });
  revalidateErp(["sales", "repairs", "stock", "accounts", "vouchers"]);
  redirect(`/erp/vouchers/${v.id}`);
}
