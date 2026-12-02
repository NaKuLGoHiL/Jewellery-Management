import "server-only";
import type { ItemStatus, Prisma, VoucherPurpose, VoucherType } from "@prisma/client";
import { db } from "./db";
import { moveItem } from "./inventory";
import { nextNumber } from "./util";
import {
  ErpError,
  assertOpenDate,
  company,
  isInterState,
  n,
  nextVoucherNo,
  postEntries,
  r2,
  r3,
  sys,
  type Entry,
} from "./erp";
import { FINANCE_TYPES, TAXED_TYPES, calcLine, voucherTotals, type VoucherInput } from "./voucher-calc";

type Tx = Prisma.TransactionClient;

const SETTLE_ACCOUNT: Record<string, "CASH" | "BANK" | "CARD" | "UPI" | "OLD_GOLD"> = {
  CASH: "CASH",
  CARD: "CARD",
  UPI: "UPI",
  BANK: "BANK",
  CHEQUE: "BANK",
  OLD_GOLD: "OLD_GOLD",
};

const d = (s?: string | null) => (s ? new Date(s) : null);

/** Quantity of a raw-material line in the material's own unit. */
async function rawQty(tx: Tx, rawMaterialId: string, l: { netWeight: number; diamondCts: number; pcs: number; grossWeight: number }) {
  const rm = await tx.rawMaterial.findUnique({ where: { id: rawMaterialId } });
  if (!rm) throw new ErpError("Raw material not found.");
  const q = rm.unit === "ct" ? n(l.diamondCts) || n(l.netWeight) : rm.unit === "pcs" ? n(l.pcs) : n(l.netWeight) || n(l.grossWeight);
  return { rm, qty: r3(q) };
}

export async function adjustRaw(
  tx: Tx,
  opts: { rawMaterialId: string; locationId: string; qty: number; type: string; reference?: string; rate?: number; userId?: string; note?: string },
) {
  const cur = await tx.rawMaterialStock.findUnique({
    where: { rawMaterialId_locationId: { rawMaterialId: opts.rawMaterialId, locationId: opts.locationId } },
  });
  const after = r3(n(cur?.quantity) + opts.qty);
  if (after < -0.0005) {
    const rm = await tx.rawMaterial.findUnique({ where: { id: opts.rawMaterialId } });
    throw new ErpError(`Not enough ${rm?.name} in stock (have ${n(cur?.quantity)} ${rm?.unit}).`);
  }
  await tx.rawMaterialStock.upsert({
    where: { rawMaterialId_locationId: { rawMaterialId: opts.rawMaterialId, locationId: opts.locationId } },
    create: { rawMaterialId: opts.rawMaterialId, locationId: opts.locationId, quantity: after },
    update: { quantity: after },
  });
  // moving average cost on inward
  if (opts.qty > 0 && opts.rate) {
    const rm = await tx.rawMaterial.findUnique({ where: { id: opts.rawMaterialId } });
    const total = await tx.rawMaterialStock.aggregate({ where: { rawMaterialId: opts.rawMaterialId }, _sum: { quantity: true } });
    const all = n(total._sum.quantity);
    const prev = all - opts.qty;
    const avg = all > 0 ? (prev * n(rm?.rate) + opts.qty * opts.rate) / all : opts.rate;
    await tx.rawMaterial.update({ where: { id: opts.rawMaterialId }, data: { rate: r2(avg) } });
  }
  await tx.rawMaterialMovement.create({
    data: {
      rawMaterialId: opts.rawMaterialId,
      locationId: opts.locationId,
      type: opts.type,
      quantity: opts.qty,
      rate: opts.rate ?? null,
      reference: opts.reference,
      note: opts.note,
      userId: opts.userId,
    },
  });
}

/**
 * Validates, numbers and posts any voucher: stock effects (tags, raw
 * material), GST, ledger entries and payment settlements, in one transaction.
 */
export async function postVoucher(input: VoucherInput, userId: string) {
  const type = input.type as VoucherType;
  const purpose = (input.purpose || "GENERAL") as VoucherPurpose;
  const date = d(input.date) ?? new Date();
  const isFinance = FINANCE_TYPES.includes(type);
  const items = (input.items ?? []).filter((l) => l.itemId || l.variantId || l.rawMaterialId || l.description?.trim());
  if (!isFinance && items.length === 0) throw new ErpError("Add at least one line.");
  if (["SALE", "SALE_RETURN", "PURCHASE", "PURCHASE_RETURN", "ISSUE", "RECEIVE", "STOCK_TRANSFER", "STOCK_JOURNAL"].includes(type) && !input.locationId) {
    throw new ErpError("Choose the stock site.");
  }
  if (["PURCHASE", "PURCHASE_RETURN"].includes(type) && !input.accountId) throw new ErpError("Choose the supplier account.");
  if (type === "ISSUE" && purpose !== "BRANCH" && !input.accountId) throw new ErpError("Choose who the goods are issued to.");
  if (["STOCK_TRANSFER"].includes(type) || (type === "ISSUE" && purpose === "BRANCH")) {
    if (!input.toLocationId) throw new ErpError("Choose the destination site.");
    if (input.toLocationId === input.locationId) throw new ErpError("Destination must differ from the source site.");
  }

  return db.$transaction(
    async (tx) => {
      await assertOpenDate(tx, date, input.locationId);
      const co = await company(tx);
      const interState = await isInterState(tx, input.accountId);
      const party =
        input.accountId ??
        (["SALE", "SALE_RETURN", "QUOTATION"].includes(type) ? await sys(tx, "CASH_CUSTOMER") : null);
      const partyAcc = party ? await tx.account.findUnique({ where: { id: party } }) : null;

      // ── totals ──
      const taxed = TAXED_TYPES.includes(type) && !(type === "PURCHASE" && purpose === "CONSIGNMENT");
      const totals = taxed
        ? voucherTotals(items, n(input.discount), 3, interState, type === "SALE" ? n(partyAcc?.tcsPct) : 0)
        : { ...voucherTotals(items, n(input.discount), 0), cgst: 0, sgst: 0, igst: 0, tcs: 0, roundOff: 0 };
      if (!taxed) totals.total = r2(totals.taxable);

      const { series, number } = await nextVoucherNo(tx, type, input.series || undefined);
      const reference = number;

      const voucher = await tx.voucher.create({
        data: {
          type,
          purpose,
          series,
          number,
          date,
          locationId: input.locationId || null,
          toLocationId: input.toLocationId || null,
          accountId: party,
          partyName: input.partyName || null,
          partyPhone: input.partyPhone || null,
          narration: input.narration || null,
          billNo: input.billNo || null,
          billDate: d(input.billDate),
          chequeNo: input.chequeNo || null,
          chequeDate: d(input.chequeDate),
          pdc: !!input.pdc,
          rateFixed: !!input.rateFixed,
          dueDate: d(input.dueDate),
          interState,
          refVoucherId: input.refVoucherId || null,
          salesOrderId: input.salesOrderId || null,
          subtotal: totals.subtotal,
          discount: n(input.discount),
          taxable: totals.taxable,
          cgst: totals.cgst,
          sgst: totals.sgst,
          igst: totals.igst,
          tcs: totals.tcs,
          roundOff: totals.roundOff,
          total: isFinance ? 0 : totals.total,
          createdById: userId,
        },
      });

      // ── item lines & stock effects ──
      let lineNo = 0;
      let fineTotal = 0;
      let labourTotal = 0;
      for (const l of isFinance ? [] : items) {
        const c = calcLine(l);
        fineTotal += c.fineWeight;
        labourTotal += c.labourAmount;
        const base = {
          voucherId: voucher.id,
          lineNo: ++lineNo,
          rawMaterialId: l.rawMaterialId || null,
          description: l.description || l.tagNumber || "Item",
          hsn: l.hsn || null,
          purity: l.purity || null,
          pcs: Math.max(1, Math.round(n(l.pcs))),
          grossWeight: n(l.grossWeight),
          lessWeight: n(l.lessWeight),
          netWeight: c.netWeight,
          touch: n(l.touch),
          wastage: n(l.wastage),
          fineWeight: c.fineWeight,
          diamondCts: n(l.diamondCts),
          stoneCts: n(l.stoneCts),
          metalRate: n(l.metalRate),
          metalValue: c.metalValue,
          labourRate: n(l.labourRate),
          labourOn: l.labourOn || "WT",
          labourAmount: c.labourAmount,
          diamondRate: n(l.diamondRate),
          diamondValue: c.diamondValue,
          stoneValue: n(l.stoneValue),
          otherCharges: n(l.otherCharges),
          discount: n(l.discount),
          amount: c.amount,
          size: l.size || null,
          remarks: l.remarks || null,
          lineStatus: l.direction ?? "OPEN",
        };

        // tagged piece moving
        if (l.itemId) {
          const move = tagMove(type, purpose);
          if (move) {
            await moveItem(tx, {
              itemId: l.itemId,
              from: move.from,
              to: move.to,
              type: move.movement,
              userId,
              reference,
              ...(move.relocate && { toLocationId: input.locationId! }),
              ...(move.transit && { transitToLocationId: input.toLocationId! }),
            });
          }
          await tx.voucherItem.create({ data: { ...base, itemId: l.itemId } });
          continue;
        }

        // new pieces from a SKU (purchase punch-in, consignment received)
        if (l.variantId && (type === "PURCHASE" || (type === "RECEIVE" && (purpose === "CONSIGNMENT" || purpose === "GENERAL")))) {
          const pcs = base.pcs;
          for (let i = 0; i < pcs; i++) {
            const tagNumber = await nextNumber("tag", "TG", 7, tx);
            const item = await tx.inventoryItem.create({
              data: {
                tagNumber,
                variantId: l.variantId,
                locationId: input.locationId!,
                grossWeight: r3(n(l.grossWeight) / pcs),
                netWeight: r3(c.netWeight / pcs),
                diamondCts: r3(n(l.diamondCts) / pcs),
                stoneCts: r3(n(l.stoneCts) / pcs),
                costPrice: r2(c.amount / pcs),
                labourCost: r2(c.labourAmount / pcs),
                supplierId: party,
                owned: purpose !== "CONSIGNMENT",
                remarks: l.remarks || null,
              },
            });
            await tx.stockMovement.create({
              data: {
                itemId: item.id,
                type: "PURCHASE",
                toLocationId: input.locationId!,
                statusAfter: "IN_STOCK",
                reference,
                userId,
              },
            });
            await tx.voucherItem.create({
              data: {
                ...base,
                itemId: item.id,
                variantId: l.variantId,
                pcs: 1,
                description: `${base.description} · ${tagNumber}`,
                grossWeight: item.grossWeight,
                netWeight: item.netWeight,
                diamondCts: item.diamondCts,
                fineWeight: r3(c.fineWeight / pcs),
                metalValue: r2(c.metalValue / pcs),
                labourAmount: r2(c.labourAmount / pcs),
                diamondValue: r2(c.diamondValue / pcs),
                amount: r2(c.amount / pcs),
              },
            });
          }
          continue;
        }

        // raw material in / out
        if (l.rawMaterialId && input.locationId) {
          const { qty } = await rawQty(tx, l.rawMaterialId, { ...l, netWeight: c.netWeight });
          const sign = rawSign(type, l.direction);
          if (sign !== 0) {
            await adjustRaw(tx, {
              rawMaterialId: l.rawMaterialId,
              locationId: input.locationId,
              qty: sign * qty,
              type: `${type}${purpose !== "GENERAL" ? "_" + purpose : ""}`,
              reference,
              rate: sign > 0 && qty ? r2(c.amount / qty) : undefined,
              userId,
            });
          }
        }
        await tx.voucherItem.create({ data: base });
      }

      // ── accounting ──
      const entries: Entry[] = [];
      const t = totals;
      const gstOut = async () => [
        { accountId: await sys(tx, "CGST_OUT"), amt: t.cgst },
        { accountId: await sys(tx, "SGST_OUT"), amt: t.sgst },
        { accountId: await sys(tx, "IGST_OUT"), amt: t.igst },
      ];
      const gstIn = async () => [
        { accountId: await sys(tx, "CGST_IN"), amt: t.cgst },
        { accountId: await sys(tx, "SGST_IN"), amt: t.sgst },
        { accountId: await sys(tx, "IGST_IN"), amt: t.igst },
      ];
      const roundOff = await sys(tx, "ROUND_OFF");

      if (type === "SALE") {
        entries.push({ accountId: party!, debit: t.total });
        entries.push({ accountId: await sys(tx, "SALES"), credit: t.taxable });
        for (const g of await gstOut()) entries.push({ accountId: g.accountId, credit: g.amt });
        if (t.tcs) entries.push({ accountId: await sys(tx, "TCS"), credit: t.tcs });
        entries.push(t.roundOff >= 0 ? { accountId: roundOff, credit: t.roundOff } : { accountId: roundOff, debit: -t.roundOff });
      } else if (type === "SALE_RETURN") {
        entries.push({ accountId: party!, credit: t.total });
        entries.push({ accountId: await sys(tx, "SALES_RETURN"), debit: t.taxable });
        for (const g of await gstOut()) entries.push({ accountId: g.accountId, debit: g.amt });
        entries.push(t.roundOff >= 0 ? { accountId: roundOff, debit: t.roundOff } : { accountId: roundOff, credit: -t.roundOff });
      } else if (type === "PURCHASE" && purpose !== "CONSIGNMENT") {
        entries.push({ accountId: party!, credit: t.total, fineCredit: fineTotal });
        entries.push({ accountId: await sys(tx, "PURCHASE"), debit: t.taxable, fineDebit: fineTotal });
        for (const g of await gstIn()) entries.push({ accountId: g.accountId, debit: g.amt });
        entries.push(t.roundOff >= 0 ? { accountId: roundOff, debit: t.roundOff } : { accountId: roundOff, credit: -t.roundOff });
      } else if (type === "PURCHASE_RETURN") {
        entries.push({ accountId: party!, debit: t.total });
        entries.push({ accountId: await sys(tx, "PURCHASE_RETURN"), credit: t.taxable });
        for (const g of await gstIn()) entries.push({ accountId: g.accountId, credit: g.amt });
        entries.push(t.roundOff >= 0 ? { accountId: roundOff, credit: t.roundOff } : { accountId: roundOff, debit: -t.roundOff });
      } else if (type === "ISSUE" && purpose === "JOB_WORK") {
        // metal given to karigar: karigar owes us fine metal
        entries.push({ accountId: party!, fineDebit: fineTotal, narration: "Metal issued" });
        entries.push({ accountId: await sys(tx, "METAL_STOCK"), fineCredit: fineTotal });
      } else if (type === "RECEIVE" && purpose === "JOB_WORK") {
        entries.push({ accountId: party!, fineCredit: fineTotal, credit: r2(labourTotal), narration: "Goods / metal received" });
        entries.push({ accountId: await sys(tx, "METAL_STOCK"), fineDebit: fineTotal });
        if (labourTotal) entries.push({ accountId: await sys(tx, "LABOUR"), debit: r2(labourTotal) });
      } else if (isFinance) {
        let dr = 0;
        let cr = 0;
        for (const fl of input.lines ?? []) {
          if (!fl.accountId || !n(fl.amount)) continue;
          if (fl.side === "Dr") dr += n(fl.amount);
          else cr += n(fl.amount);
          entries.push({ accountId: fl.accountId, [fl.side === "Dr" ? "debit" : "credit"]: r2(n(fl.amount)), narration: fl.narration || null });
        }
        const diff = r2(dr - cr);
        if (["RECEIPT", "PAYMENT", "CONTRA", "EXPENSE"].includes(type) && diff !== 0) {
          if (!input.cashAccountId) throw new ErpError("Choose the cash / bank account.");
          entries.push(diff > 0 ? { accountId: input.cashAccountId, credit: diff } : { accountId: input.cashAccountId, debit: -diff });
        }
        const total = r2(Math.max(dr, cr));
        if (!total) throw new ErpError("Enter at least one amount.");
        await tx.voucher.update({ where: { id: voucher.id }, data: { total } });
      }

      // ── payments received / made against the bill ──
      let settled = 0;
      if (["SALE", "SALE_RETURN", "PURCHASE", "PURCHASE_RETURN"].includes(type)) {
        for (const s of input.settlements ?? []) {
          const amt = r2(n(s.amount));
          if (!amt) continue;
          const acc = s.accountId || (SETTLE_ACCOUNT[s.mode] ? await sys(tx, SETTLE_ACCOUNT[s.mode]) : null);
          if (!acc) throw new ErpError(`Choose an account for ${s.mode}.`);
          const inflow = type === "SALE" || type === "PURCHASE_RETURN";
          entries.push({ accountId: acc, [inflow ? "debit" : "credit"]: amt, narration: s.mode });
          entries.push({ accountId: party!, [inflow ? "credit" : "debit"]: amt, narration: s.mode });
          await tx.voucherSettlement.create({ data: { voucherId: voucher.id, mode: s.mode, accountId: acc, amount: amt, reference: s.reference || null } });
          settled += amt;
        }
        if (settled > t.total + 0.5) throw new ErpError("Payments exceed the bill total.");
        await tx.voucher.update({ where: { id: voucher.id }, data: { settled } });
      }

      if (entries.length) await postEntries(tx, voucher.id, date, entries);

      // loyalty: 1 point per ₹1,000 billed
      if (type === "SALE" && partyAcc && partyAcc.code !== "CASH_CUSTOMER") {
        await tx.account.update({ where: { id: partyAcc.id }, data: { loyaltyPoints: { increment: Math.floor(t.total / 1000) } } });
      }
      // consignment / approval return closes the original lines
      if (input.refVoucherId && (type === "RECEIVE" || type === "SALE")) {
        const ids = items.map((i) => i.itemId).filter(Boolean) as string[];
        await tx.voucherItem.updateMany({
          where: { voucherId: input.refVoucherId, itemId: { in: ids } },
          data: { lineStatus: type === "SALE" ? "SOLD" : "RETURNED" },
        });
      }
      if (co.freezeDate && date <= co.freezeDate) throw new ErpError("Period frozen.");
      return voucher;
    },
    { timeout: 30000 },
  );
}

/** How a tagged piece moves for each voucher type. */
function tagMove(type: VoucherType, purpose: VoucherPurpose):
  | { from: ItemStatus[]; to: ItemStatus; movement: Prisma.StockMovementCreateInput["type"]; relocate?: boolean; transit?: boolean }
  | null {
  switch (type) {
    case "SALE":
      return { from: ["IN_STOCK", "ON_APPROVAL", "RESERVED"], to: "SOLD", movement: "SALE" };
    case "SALE_RETURN":
      return { from: ["SOLD"], to: "IN_STOCK", movement: "SALE_RETURN", relocate: true };
    case "PURCHASE_RETURN":
      return { from: ["IN_STOCK"], to: "RETURNED", movement: "PURCHASE_RETURN" };
    case "ISSUE":
      if (purpose === "APPROVAL") return { from: ["IN_STOCK"], to: "ON_APPROVAL", movement: "ISSUE" };
      if (purpose === "BRANCH") return { from: ["IN_STOCK"], to: "IN_TRANSIT", movement: "TRANSFER_OUT", transit: true };
      if (purpose === "CONSIGNMENT") return { from: ["IN_STOCK"], to: "RETURNED", movement: "ISSUE" }; // return consigned goods
      return { from: ["IN_STOCK"], to: "ON_APPROVAL", movement: "ISSUE" };
    case "RECEIVE":
      if (purpose === "BRANCH") return { from: ["IN_TRANSIT"], to: "IN_STOCK", movement: "TRANSFER_IN", relocate: true };
      return { from: ["ON_APPROVAL"], to: "IN_STOCK", movement: "RECEIVE" };
    case "STOCK_TRANSFER":
      return { from: ["IN_STOCK"], to: "IN_TRANSIT", movement: "TRANSFER_OUT", transit: true };
    default:
      return null; // quotation etc.
  }
}

function rawSign(type: VoucherType, direction?: "IN" | "OUT") {
  if (type === "STOCK_JOURNAL") return direction === "OUT" ? -1 : 1;
  if (["PURCHASE", "RECEIVE"].includes(type)) return 1;
  if (["PURCHASE_RETURN", "ISSUE", "SALE"].includes(type)) return -1;
  return 0;
}

/** Cancels a voucher: reverses tag movements and raw stock; ledger drops out (status). */
export async function cancelVoucher(voucherId: string, userId: string, reason: string) {
  return db.$transaction(async (tx) => {
    const v = await tx.voucher.findUnique({ where: { id: voucherId }, include: { items: true } });
    if (!v) throw new ErpError("Voucher not found.");
    if (v.status === "CANCELLED") throw new ErpError("Already cancelled.");
    await assertOpenDate(tx, v.date, null);
    for (const l of v.items) {
      if (l.itemId) {
        const back = reverseMove(v.type, v.purpose);
        if (back === "DELETE") {
          const item = await tx.inventoryItem.findUnique({ where: { id: l.itemId } });
          if (item?.status !== "IN_STOCK") throw new ErpError(`Tag ${item?.tagNumber} has moved on; cannot cancel this purchase.`);
          await moveItem(tx, { itemId: l.itemId, from: ["IN_STOCK"], to: "RETURNED", type: "ADJUSTMENT", userId, reference: v.number, note: "Voucher cancelled" });
        } else if (back) {
          await moveItem(tx, { itemId: l.itemId, from: back.from, to: back.to, type: "ADJUSTMENT", userId, reference: v.number, note: "Voucher cancelled" });
        }
      } else if (l.rawMaterialId && v.locationId) {
        const sign = rawSign(v.type, l.lineStatus === "OUT" ? "OUT" : "IN");
        const { qty } = await rawQty(tx, l.rawMaterialId, { netWeight: n(l.netWeight), diamondCts: n(l.diamondCts), pcs: l.pcs, grossWeight: n(l.grossWeight) });
        if (sign) await adjustRaw(tx, { rawMaterialId: l.rawMaterialId, locationId: v.locationId, qty: -sign * qty, type: "CANCEL", reference: v.number, userId });
      }
    }
    return tx.voucher.update({ where: { id: v.id }, data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason } });
  });
}

function reverseMove(type: VoucherType, purpose: VoucherPurpose): { from: ItemStatus[]; to: ItemStatus } | "DELETE" | null {
  switch (type) {
    case "SALE":
      return { from: ["SOLD"], to: "IN_STOCK" };
    case "SALE_RETURN":
      return { from: ["IN_STOCK"], to: "SOLD" };
    case "PURCHASE":
      return "DELETE";
    case "PURCHASE_RETURN":
      return { from: ["RETURNED"], to: "IN_STOCK" };
    case "ISSUE":
      return purpose === "BRANCH" ? { from: ["IN_TRANSIT"], to: "IN_STOCK" } : { from: ["ON_APPROVAL", "RETURNED"], to: "IN_STOCK" };
    case "RECEIVE":
      return purpose === "CONSIGNMENT" || purpose === "GENERAL" ? "DELETE" : { from: ["IN_STOCK"], to: purpose === "BRANCH" ? "IN_TRANSIT" : "ON_APPROVAL" };
    case "STOCK_TRANSFER":
      return { from: ["IN_TRANSIT"], to: "IN_STOCK" };
    default:
      return null;
  }
}
