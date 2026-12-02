import "server-only";
import type { Prisma, VoucherType } from "@prisma/client";
import { db } from "./db";

type Tx = Prisma.TransactionClient;
type Client = Tx | typeof db;

export const n = (v: unknown) => Number(v ?? 0) || 0;
export const r2 = (v: number) => Math.round(v * 100) / 100;
export const r3 = (v: number) => Math.round(v * 1000) / 1000;

export class ErpError extends Error {}

/** System ledger accounts are found by code, e.g. sys(tx, "SALES"). */
export const SYS = {
  CASH: "CASH",
  BANK: "BANK",
  CARD: "CARD",
  UPI: "UPI",
  SALES: "SALES",
  SALES_RETURN: "SALES_RETURN",
  PURCHASE: "PURCHASE",
  PURCHASE_RETURN: "PURCHASE_RETURN",
  CGST_OUT: "CGST_OUT",
  SGST_OUT: "SGST_OUT",
  IGST_OUT: "IGST_OUT",
  CGST_IN: "CGST_IN",
  SGST_IN: "SGST_IN",
  IGST_IN: "IGST_IN",
  TCS: "TCS",
  ROUND_OFF: "ROUND_OFF",
  DISCOUNT: "DISCOUNT",
  LABOUR: "LABOUR",
  REPAIR_INCOME: "REPAIR_INCOME",
  OLD_GOLD: "OLD_GOLD",
  METAL_STOCK: "METAL_STOCK",
  CASH_CUSTOMER: "CASH_CUSTOMER",
  ONLINE_SALES: "ONLINE_SALES",
} as const;

export async function sys(tx: Client, code: keyof typeof SYS) {
  const a = await tx.account.findUnique({ where: { code }, select: { id: true } });
  if (!a) throw new ErpError(`System account ${code} is missing. Run the seed.`);
  return a.id;
}

export async function company(tx: Client = db) {
  const c = await tx.companySetting.findUnique({ where: { id: "default" } });
  if (!c) throw new ErpError("Company settings are missing. Run the seed.");
  return c;
}

export const VOUCHER_LABEL: Record<VoucherType, string> = {
  RECEIPT: "Receipt",
  PAYMENT: "Payment",
  CONTRA: "Contra",
  JOURNAL: "Journal",
  SALE: "Sale",
  SALE_RETURN: "Sale Return",
  PURCHASE: "Purchase",
  PURCHASE_RETURN: "Purchase Return",
  ISSUE: "Issue",
  RECEIVE: "Receive",
  QUOTATION: "Quotation",
  CREDIT_NOTE: "Credit Note",
  DEBIT_NOTE: "Debit Note",
  EXPENSE: "Expense",
  STOCK_TRANSFER: "Stock Transfer",
  STOCK_JOURNAL: "Stock Journal",
};

/** Next document number from a voucher series ("SB-63"). Creates the series if new. */
export async function nextVoucherNo(tx: Tx, type: VoucherType, seriesName?: string) {
  const series = seriesName
    ? await tx.voucherSeries.findUnique({ where: { type_name: { type, name: seriesName } } })
    : await tx.voucherSeries.findFirst({ where: { type, active: true }, orderBy: { name: "asc" } });
  if (!series) throw new ErpError(`No voucher series set up for ${VOUCHER_LABEL[type]}.`);
  const s = await tx.voucherSeries.update({ where: { id: series.id }, data: { nextNo: { increment: 1 } } });
  return { series: s.name, number: `${s.prefix}${s.nextNo - 1}` };
}

/** Rejects dates in a frozen period or a store day already closed. */
export async function assertOpenDate(tx: Client, date: Date, locationId?: string | null) {
  const c = await company(tx);
  if (c.freezeDate && date <= c.freezeDate) {
    throw new ErpError(`Books are frozen up to ${c.freezeDate.toLocaleDateString("en-IN")}. Choose a later date.`);
  }
  if (locationId) {
    const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const closed = await tx.dayClose.findUnique({ where: { locationId_date: { locationId, date: day } } });
    if (closed) throw new ErpError("This day is already closed for the selected site.");
  }
}

/** GST on jewellery (3%) or services; intra-state splits into CGST + SGST. */
export function gst(taxable: number, ratePct: number, interState: boolean) {
  const total = r2((taxable * ratePct) / 100);
  if (interState) return { cgst: 0, sgst: 0, igst: total };
  const half = r2(total / 2);
  return { cgst: half, sgst: r2(total - half), igst: 0 };
}

/** Whether a party is in another state than the company (→ IGST). */
export async function isInterState(tx: Client, accountId?: string | null) {
  if (!accountId) return false;
  const [c, a] = await Promise.all([company(tx), tx.account.findUnique({ where: { id: accountId } })]);
  const code = a?.stateCode || a?.gstin?.slice(0, 2);
  return !!code && code !== c.stateCode;
}

export type Entry = {
  accountId: string;
  debit?: number;
  credit?: number;
  fineDebit?: number;
  fineCredit?: number;
  narration?: string | null;
};

/** Writes ledger entries for a voucher; money side must balance. */
export async function postEntries(tx: Tx, voucherId: string, date: Date, entries: Entry[]) {
  const rows = entries.filter((e) => n(e.debit) || n(e.credit) || n(e.fineDebit) || n(e.fineCredit));
  const dr = r2(rows.reduce((s, e) => s + n(e.debit), 0));
  const cr = r2(rows.reduce((s, e) => s + n(e.credit), 0));
  if (Math.abs(dr - cr) > 0.01) throw new ErpError(`Voucher does not balance: Dr ${dr} vs Cr ${cr}.`);
  await tx.ledgerEntry.createMany({
    data: rows.map((e) => ({
      voucherId,
      accountId: e.accountId,
      date,
      debit: r2(n(e.debit)),
      credit: r2(n(e.credit)),
      fineDebit: r3(n(e.fineDebit)),
      fineCredit: r3(n(e.fineCredit)),
      narration: e.narration ?? null,
    })),
  });
}

/** Closing balance (+Dr / -Cr) and fine-metal balance of accounts, up to a date. */
export async function balances(accountIds?: string[], upTo?: Date) {
  const where: Prisma.LedgerEntryWhereInput = {
    voucher: { status: "POSTED" },
    ...(accountIds && { accountId: { in: accountIds } }),
    ...(upTo && { date: { lte: upTo } }),
  };
  const [sums, accounts] = await Promise.all([
    db.ledgerEntry.groupBy({
      by: ["accountId"],
      where,
      _sum: { debit: true, credit: true, fineDebit: true, fineCredit: true },
    }),
    db.account.findMany({
      where: accountIds ? { id: { in: accountIds } } : {},
      select: { id: true, openingBalance: true, openingFine: true },
    }),
  ]);
  const map = new Map<string, { amount: number; fine: number; dr: number; cr: number }>();
  for (const a of accounts) map.set(a.id, { amount: n(a.openingBalance), fine: n(a.openingFine), dr: 0, cr: 0 });
  for (const s of sums) {
    const m = map.get(s.accountId) ?? { amount: 0, fine: 0, dr: 0, cr: 0 };
    m.dr = n(s._sum.debit);
    m.cr = n(s._sum.credit);
    m.amount = r2(m.amount + m.dr - m.cr);
    m.fine = r3(m.fine + n(s._sum.fineDebit) - n(s._sum.fineCredit));
    map.set(s.accountId, m);
  }
  return map;
}

export const drcr = (v: number) => `${Math.abs(v).toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 2 })} ${v >= 0 ? "Dr" : "Cr"}`;

/**
 * Approval matrix: returns the role that must approve, or null if no rule
 * applies (amount under every threshold).
 */
export async function approverFor(kind: string, amount: number, tx: Client = db) {
  const rule = await tx.approvalRule.findFirst({
    where: { kind, active: true, minAmount: { lte: amount } },
    orderBy: { minAmount: "desc" },
  });
  return rule?.approverRole ?? null;
}

export async function requestApproval(
  tx: Client,
  opts: { kind: string; entity: string; entityId: string; amount: number; summary: string; approverRole: string; requestedBy: string },
) {
  return tx.approvalRequest.create({ data: opts });
}

/** Fine weight in grams of pure metal. */
export const fineOf = (net: number, touch: number, wastage = 0) => r3((net * (touch + wastage)) / 100);

/** Standard purity → touch % (fineness). */
export const TOUCH: Record<string, number> = {
  "24K": 99.9,
  "22K": 91.6,
  "18K": 75,
  "14K": 58.5,
  "9K": 37.5,
  "925": 92.5,
  "999": 99.9,
  "950": 95,
};

/** Rupees in Indian words for invoices. */
export function inWords(amount: number) {
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (x: number) => (x < 20 ? ones[x] : `${tens[Math.floor(x / 10)]}${x % 10 ? " " + ones[x % 10] : ""}`);
  const three = (x: number) => (x >= 100 ? `${ones[Math.floor(x / 100)]} Hundred${x % 100 ? " " + two(x % 100) : ""}` : two(x));
  const words = (x: number): string => {
    if (x === 0) return "Zero";
    const parts: string[] = [];
    const crore = Math.floor(x / 1e7);
    const lakh = Math.floor((x % 1e7) / 1e5);
    const thousand = Math.floor((x % 1e5) / 1e3);
    const rest = x % 1e3;
    if (crore) parts.push(`${words(crore)} Crore`);
    if (lakh) parts.push(`${two(lakh)} Lakh`);
    if (thousand) parts.push(`${two(thousand)} Thousand`);
    if (rest) parts.push(three(rest));
    return parts.join(" ");
  };
  const rupees = Math.floor(Math.abs(amount));
  const paise = Math.round((Math.abs(amount) - rupees) * 100);
  return `Rs. ${words(rupees)}${paise ? ` and ${two(paise)} Paise` : ""} Only`;
}
