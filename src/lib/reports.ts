import "server-only";
import type { AccountNature, Prisma, VoucherType } from "@prisma/client";
import { db } from "./db";
import { VOUCHER_LABEL, balances, company, n, r2, r3 } from "./erp";
import { currentRates } from "./pricing";
import type { PermissionKey } from "./permissions";

export type Col = { key: string; label: string; align?: "right"; fmt?: "money" | "wt" | "ct" | "date" | "num" | "drcr" };
export type Filters = { from: Date; to: Date; locationId?: string; q?: string };
export type ReportResult = { columns: Col[]; rows: Record<string, unknown>[]; totals?: Record<string, unknown>; note?: string };
type Report = { slug: string; title: string; group: string; perm: PermissionKey; desc: string; run: (f: Filters) => Promise<ReportResult> };

const posted = { status: "POSTED" as const };
const inRange = (f: Filters) => ({ gte: f.from, lte: f.to });
const sumBy = <T,>(rows: T[], k: keyof T) => rows.reduce((s, r) => s + n(r[k]), 0);
const totalsOf = (rows: Record<string, unknown>[], keys: string[], label = "Total") => {
  const t: Record<string, unknown> = { _label: label };
  for (const k of keys) t[k] = r2(rows.reduce((s, r) => s + n(r[k]), 0));
  return t;
};
const days = (d: Date) => Math.floor((Date.now() - d.getTime()) / 86400_000);

async function voucherRegister(types: VoucherType[], f: Filters): Promise<ReportResult> {
  const vs = await db.voucher.findMany({
    where: { type: { in: types }, date: inRange(f), ...posted, ...(f.locationId && { locationId: f.locationId }) },
    include: { account: true, location: true, items: true },
    orderBy: { date: "asc" },
  });
  const rows = vs.map((v) => ({
    date: v.date,
    number: v.number,
    _href: `/erp/vouchers/${v.id}`,
    type: VOUCHER_LABEL[v.type],
    party: v.account?.code === "CASH_CUSTOMER" ? v.partyName || "Cash customer" : v.account?.name,
    gstin: v.account?.gstin ?? "",
    site: v.location?.name ?? "",
    gross: r3(sumBy(v.items, "grossWeight")),
    net: r3(sumBy(v.items, "netWeight")),
    dia: r3(sumBy(v.items, "diamondCts")),
    taxable: n(v.taxable),
    gst: r2(n(v.cgst) + n(v.sgst) + n(v.igst)),
    total: n(v.total),
    settled: n(v.settled),
  }));
  return {
    columns: [
      { key: "date", label: "Date", fmt: "date" }, { key: "number", label: "No." }, { key: "party", label: "Party" }, { key: "gstin", label: "GSTIN" }, { key: "site", label: "Site" },
      { key: "gross", label: "Gross wt", align: "right", fmt: "wt" }, { key: "net", label: "Net wt", align: "right", fmt: "wt" }, { key: "dia", label: "Dia ct", align: "right", fmt: "ct" },
      { key: "taxable", label: "Taxable", align: "right", fmt: "money" }, { key: "gst", label: "GST", align: "right", fmt: "money" }, { key: "total", label: "Total", align: "right", fmt: "money" }, { key: "settled", label: "Paid", align: "right", fmt: "money" },
    ],
    rows,
    totals: totalsOf(rows, ["gross", "net", "dia", "taxable", "gst", "total", "settled"]),
  };
}

async function trialRows(upTo: Date) {
  const accounts = await db.account.findMany({ include: { group: true }, orderBy: { name: "asc" } });
  const bal = await balances(undefined, upTo);
  return accounts.map((a) => ({ a, nature: a.group.nature as AccountNature, bal: bal.get(a.id)?.amount ?? n(a.openingBalance) })).filter((r) => Math.abs(r.bal) > 0.009);
}

async function closingStockValue(locationId?: string) {
  const [items, raw] = await Promise.all([
    db.inventoryItem.aggregate({ where: { status: { in: ["IN_STOCK", "RESERVED", "IN_TRANSIT", "ON_APPROVAL"] }, owned: true, ...(locationId && { locationId }) }, _sum: { costPrice: true } }),
    db.rawMaterialStock.findMany({ where: locationId ? { locationId } : {}, include: { rawMaterial: true } }),
  ]);
  return r2(n(items._sum.costPrice) + raw.reduce((s, r) => s + n(r.quantity) * n(r.rawMaterial.rate), 0));
}

async function profitLoss(f: Filters) {
  const where = (codes: string[]) => ({ account: { group: { nature: { in: codes as AccountNature[] } } }, voucher: posted, date: inRange(f) });
  const [inc, exp, openStockAcc, closing] = await Promise.all([
    db.ledgerEntry.groupBy({ by: ["accountId"], where: where(["INCOME"]), _sum: { debit: true, credit: true } }),
    db.ledgerEntry.groupBy({ by: ["accountId"], where: where(["EXPENSE"]), _sum: { debit: true, credit: true } }),
    db.account.findUnique({ where: { code: "OPENING_STOCK" } }),
    closingStockValue(),
  ]);
  const names = new Map((await db.account.findMany({ select: { id: true, name: true } })).map((a) => [a.id, a.name]));
  const income = inc.map((r) => ({ name: names.get(r.accountId)!, amt: r2(n(r._sum.credit) - n(r._sum.debit)) })).filter((r) => r.amt);
  const expense = exp.map((r) => ({ name: names.get(r.accountId)!, amt: r2(n(r._sum.debit) - n(r._sum.credit)) })).filter((r) => r.amt);
  const openingStock = n(openStockAcc?.openingBalance);
  const totalInc = r2(income.reduce((s, r) => s + r.amt, 0) + closing);
  const totalExp = r2(expense.reduce((s, r) => s + r.amt, 0) + openingStock);
  return { income, expense, openingStock, closing, totalInc, totalExp, profit: r2(totalInc - totalExp) };
}

export const REPORTS: Report[] = [
  // ───── Finance ─────
  {
    slug: "day-book", title: "Day book", group: "Finance", perm: "finance.reports", desc: "Every voucher posted in the period with debit/credit totals.",
    run: async (f) => {
      const es = await db.ledgerEntry.findMany({ where: { date: inRange(f), voucher: posted }, include: { account: true, voucher: true }, orderBy: [{ date: "asc" }, { voucher: { number: "asc" } }] });
      const rows = es.map((e) => ({ date: e.date, number: e.voucher.number, _href: `/erp/vouchers/${e.voucherId}`, type: VOUCHER_LABEL[e.voucher.type], account: e.account.name, narration: e.narration ?? e.voucher.narration ?? "", debit: n(e.debit), credit: n(e.credit) }));
      return { columns: [{ key: "date", label: "Date", fmt: "date" }, { key: "number", label: "Voucher" }, { key: "type", label: "Type" }, { key: "account", label: "Account" }, { key: "narration", label: "Narration" }, { key: "debit", label: "Debit", align: "right", fmt: "money" }, { key: "credit", label: "Credit", align: "right", fmt: "money" }], rows, totals: totalsOf(rows, ["debit", "credit"]) };
    },
  },
  ...(["CASH", "BANK"] as const).map((kind): Report => ({
    slug: `${kind.toLowerCase()}-book`, title: kind === "CASH" ? "Cash book" : "Bank book", group: "Finance", perm: "finance.reports", desc: `Receipts and payments through ${kind.toLowerCase()} accounts with running balance.`,
    run: async (f) => {
      const accs = await db.account.findMany({ where: { kind } });
      const ids = accs.map((a) => a.id);
      const open = await balances(ids, new Date(f.from.getTime() - 1));
      let run = ids.reduce((s, id) => s + (open.get(id)?.amount ?? 0), 0);
      const es = await db.ledgerEntry.findMany({ where: { accountId: { in: ids }, date: inRange(f), voucher: posted }, include: { voucher: { include: { account: true } }, account: true }, orderBy: [{ date: "asc" }, { voucher: { createdAt: "asc" } }] });
      const rows = [{ date: f.from, number: "", account: "", party: "Opening balance", receipt: 0, payment: 0, balance: run }, ...es.map((e) => {
        run += n(e.debit) - n(e.credit);
        return { date: e.date, number: e.voucher.number, _href: `/erp/vouchers/${e.voucherId}`, account: e.account.name, party: e.voucher.account?.name ?? e.voucher.narration ?? "", receipt: n(e.debit), payment: n(e.credit), balance: r2(run) };
      })];
      return { columns: [{ key: "date", label: "Date", fmt: "date" }, { key: "number", label: "Voucher" }, { key: "account", label: kind === "CASH" ? "Cash a/c" : "Bank" }, { key: "party", label: "Party / narration" }, { key: "receipt", label: "Receipt", align: "right", fmt: "money" }, { key: "payment", label: "Payment", align: "right", fmt: "money" }, { key: "balance", label: "Balance", align: "right", fmt: "drcr" }], rows, totals: totalsOf(rows.slice(1), ["receipt", "payment"]) };
    },
  })),
  {
    slug: "trial-balance", title: "Trial balance", group: "Finance", perm: "finance.reports", desc: "Closing debit and credit balance of every ledger up to the end date.",
    run: async (f) => {
      const tb = await trialRows(f.to);
      const rows = tb.map((r) => ({ account: r.a.name, _href: `/erp/accounts/${r.a.id}`, group: r.a.group.name, nature: r.nature.toLowerCase(), debit: r.bal > 0 ? r2(r.bal) : 0, credit: r.bal < 0 ? r2(-r.bal) : 0 }));
      return { columns: [{ key: "account", label: "Account" }, { key: "group", label: "Group" }, { key: "nature", label: "Nature" }, { key: "debit", label: "Debit", align: "right", fmt: "money" }, { key: "credit", label: "Credit", align: "right", fmt: "money" }], rows, totals: totalsOf(rows, ["debit", "credit"]) };
    },
  },
  {
    slug: "profit-loss", title: "Profit & loss", group: "Finance", perm: "finance.reports", desc: "Income less expenses for the period, with opening and closing stock.",
    run: async (f) => {
      const p = await profitLoss(f);
      const rows = [
        ...p.expense.map((e) => ({ side: "Expense", head: e.name, amount: e.amt })),
        { side: "Expense", head: "Opening stock", amount: p.openingStock },
        ...p.income.map((e) => ({ side: "Income", head: e.name, amount: e.amt })),
        { side: "Income", head: "Closing stock (at cost)", amount: p.closing },
        { side: p.profit >= 0 ? "Net profit" : "Net loss", head: "", amount: Math.abs(p.profit) },
      ];
      return { columns: [{ key: "side", label: "Side" }, { key: "head", label: "Head" }, { key: "amount", label: "Amount", align: "right", fmt: "money" }], rows, note: `Income ${p.totalInc.toLocaleString("en-IN")} − expenses ${p.totalExp.toLocaleString("en-IN")}` };
    },
  },
  {
    slug: "balance-sheet", title: "Balance sheet", group: "Finance", perm: "finance.reports", desc: "Assets and liabilities at the end date, including period profit and stock.",
    run: async (f) => {
      const [tb, p] = await Promise.all([trialRows(f.to), profitLoss({ ...f, from: (await company()).fyStart })]);
      const liab = tb.filter((r) => r.nature === "LIABILITY").map((r) => ({ side: "Liabilities", head: r.a.name, group: r.a.group.name, amount: r2(-r.bal) }));
      const assets = tb.filter((r) => r.nature === "ASSET" && r.a.code !== "OPENING_STOCK").map((r) => ({ side: "Assets", head: r.a.name, group: r.a.group.name, amount: r2(r.bal) }));
      const rows = [...liab, { side: "Liabilities", head: "Profit & loss (current year)", group: "Capital", amount: p.profit }, ...assets, { side: "Assets", head: "Closing stock (at cost)", group: "Stock", amount: p.closing }];
      const L = r2(rows.filter((r) => r.side === "Liabilities").reduce((s, r) => s + r.amount, 0));
      const A = r2(rows.filter((r) => r.side === "Assets").reduce((s, r) => s + r.amount, 0));
      return { columns: [{ key: "side", label: "Side" }, { key: "group", label: "Group" }, { key: "head", label: "Head" }, { key: "amount", label: "Amount", align: "right", fmt: "money" }], rows, note: `Liabilities ${L.toLocaleString("en-IN")} · Assets ${A.toLocaleString("en-IN")}${Math.abs(L - A) > 1 ? " · difference " + r2(A - L) : " · balanced"}` };
    },
  },
  ...(["receivable", "payable"] as const).map((side): Report => ({
    slug: `outstanding-${side}`, title: side === "receivable" ? "Outstanding receivables" : "Outstanding payables", group: "Finance", perm: "finance.reports", desc: "Party balances with ageing of unpaid bills (0-30, 31-60, 61-90, 90+ days).",
    run: async (f) => {
      const kinds = side === "receivable" ? ["CUSTOMER"] : ["SUPPLIER", "KARIGAR"];
      const accs = await db.account.findMany({ where: { kind: { in: kinds as never } } });
      const bal = await balances(accs.map((a) => a.id), f.to);
      const bills = await db.voucher.findMany({ where: { accountId: { in: accs.map((a) => a.id) }, type: { in: side === "receivable" ? ["SALE"] : ["PURCHASE"] }, ...posted }, orderBy: { date: "desc" } });
      const rows = accs.map((a) => {
        let out = side === "receivable" ? bal.get(a.id)?.amount ?? 0 : -(bal.get(a.id)?.amount ?? 0);
        const age = { b30: 0, b60: 0, b90: 0, b90p: 0 };
        for (const b of bills.filter((x) => x.accountId === a.id)) {
          if (out <= 0) break;
          const amt = Math.min(out, n(b.total));
          const d = days(b.date);
          if (d <= 30) age.b30 += amt; else if (d <= 60) age.b60 += amt; else if (d <= 90) age.b90 += amt; else age.b90p += amt;
          out -= amt;
        }
        if (out > 0) age.b90p += out; // opening balances
        const total = r2(age.b30 + age.b60 + age.b90 + age.b90p);
        return { party: a.name, _href: `/erp/accounts/${a.id}`, mobile: a.mobile ?? "", creditDays: a.creditDays, b30: r2(age.b30), b60: r2(age.b60), b90: r2(age.b90), b90p: r2(age.b90p), total, fine: r3(bal.get(a.id)?.fine ?? 0) };
      }).filter((r) => r.total > 0.5 || Math.abs(r.fine) > 0.0005);
      return { columns: [{ key: "party", label: "Party" }, { key: "mobile", label: "Mobile" }, { key: "creditDays", label: "Credit days", align: "right" }, { key: "b30", label: "0-30", align: "right", fmt: "money" }, { key: "b60", label: "31-60", align: "right", fmt: "money" }, { key: "b90", label: "61-90", align: "right", fmt: "money" }, { key: "b90p", label: "90+", align: "right", fmt: "money" }, { key: "total", label: "Total", align: "right", fmt: "money" }, { key: "fine", label: "Fine (g)", align: "right", fmt: "wt" }], rows, totals: totalsOf(rows, ["b30", "b60", "b90", "b90p", "total"]) };
    },
  })),
  {
    slug: "cheque-register", title: "Cheque & PDC register", group: "Finance", perm: "finance.reports", desc: "Cheques received/issued, post-dated cheques due and clearing status.",
    run: async (f) => {
      const vs = await db.voucher.findMany({ where: { chequeNo: { not: null }, ...posted, date: inRange(f) }, include: { account: true, entries: { include: { account: true } } }, orderBy: { chequeDate: "asc" } });
      const rows = vs.map((v) => {
        const bank = v.entries.find((e) => e.account.kind === "BANK");
        return { chequeDate: v.chequeDate ?? v.date, chequeNo: v.chequeNo, number: v.number, _href: `/erp/vouchers/${v.id}`, type: VOUCHER_LABEL[v.type], party: v.entries.find((e) => e.account.kind !== "BANK" && e.account.kind !== "CASH")?.account.name ?? "", pdc: v.pdc ? "PDC" : "", amount: n(v.total), status: bank?.clearedAt ? `Cleared ${bank.clearedAt.toLocaleDateString("en-IN")}` : "Uncleared" };
      });
      return { columns: [{ key: "chequeDate", label: "Cheque date", fmt: "date" }, { key: "chequeNo", label: "Cheque no." }, { key: "number", label: "Voucher" }, { key: "type", label: "Type" }, { key: "party", label: "Party" }, { key: "pdc", label: "PDC" }, { key: "amount", label: "Amount", align: "right", fmt: "money" }, { key: "status", label: "Status" }], rows, totals: totalsOf(rows, ["amount"]) };
    },
  },

  // ───── GST ─────
  {
    slug: "gstr1", title: "GSTR-1 (outward supplies)", group: "GST", perm: "finance.reports", desc: "B2B invoices by GSTIN and B2C summary for return filing.",
    run: async (f) => {
      const vs = await db.voucher.findMany({ where: { type: { in: ["SALE", "SALE_RETURN"] }, date: inRange(f), ...posted }, include: { account: true }, orderBy: { date: "asc" } });
      const rows = vs.map((v) => {
        const s = v.type === "SALE_RETURN" ? -1 : 1;
        return { section: v.account?.gstin ? "B2B" : v.interState && n(v.total) > 250000 ? "B2CL" : "B2CS", date: v.date, number: v.number, _href: `/erp/vouchers/${v.id}`, gstin: v.account?.gstin ?? "", party: v.account?.code === "CASH_CUSTOMER" ? v.partyName ?? "Cash" : v.account?.name, pos: v.interState ? v.account?.stateCode ?? "" : "27", rate: "3%", taxable: s * n(v.taxable), igst: s * n(v.igst), cgst: s * n(v.cgst), sgst: s * n(v.sgst), total: s * n(v.total) };
      });
      return { columns: [{ key: "section", label: "Section" }, { key: "date", label: "Date", fmt: "date" }, { key: "number", label: "Invoice" }, { key: "gstin", label: "GSTIN" }, { key: "party", label: "Party" }, { key: "pos", label: "POS" }, { key: "rate", label: "Rate" }, { key: "taxable", label: "Taxable", align: "right", fmt: "money" }, { key: "igst", label: "IGST", align: "right", fmt: "money" }, { key: "cgst", label: "CGST", align: "right", fmt: "money" }, { key: "sgst", label: "SGST", align: "right", fmt: "money" }, { key: "total", label: "Invoice value", align: "right", fmt: "money" }], rows, totals: totalsOf(rows, ["taxable", "igst", "cgst", "sgst", "total"]) };
    },
  },
  {
    slug: "hsn-summary", title: "HSN summary", group: "GST", perm: "finance.reports", desc: "Quantity, weight and taxable value by HSN code (GSTR-1 table 12).",
    run: async (f) => {
      const items = await db.voucherItem.findMany({ where: { voucher: { type: "SALE", date: inRange(f), ...posted } }, include: { voucher: true } });
      const map = new Map<string, { hsn: string; pcs: number; wt: number; value: number }>();
      for (const i of items) {
        const k = i.hsn ?? "7113";
        const m = map.get(k) ?? { hsn: k, pcs: 0, wt: 0, value: 0 };
        m.pcs += i.pcs; m.wt += n(i.netWeight); m.value += n(i.amount);
        map.set(k, m);
      }
      const rows = [...map.values()].map((m) => ({ ...m, wt: r3(m.wt), value: r2(m.value), tax: r2(m.value * 0.03) }));
      return { columns: [{ key: "hsn", label: "HSN" }, { key: "pcs", label: "Pieces", align: "right" }, { key: "wt", label: "Net wt (g)", align: "right", fmt: "wt" }, { key: "value", label: "Value", align: "right", fmt: "money" }, { key: "tax", label: "Tax @3%", align: "right", fmt: "money" }], rows, totals: totalsOf(rows, ["pcs", "wt", "value", "tax"]), note: "Values are before invoice-level discount." };
    },
  },
  {
    slug: "gstr3b", title: "GSTR-3B summary", group: "GST", perm: "finance.reports", desc: "Output tax on sales vs input tax credit on purchases; net payable.",
    run: async (f) => {
      const codes = ["CGST_OUT", "SGST_OUT", "IGST_OUT", "CGST_IN", "SGST_IN", "IGST_IN"];
      const accs = await db.account.findMany({ where: { code: { in: codes } } });
      const sums = await db.ledgerEntry.groupBy({ by: ["accountId"], where: { accountId: { in: accs.map((a) => a.id) }, date: inRange(f), voucher: posted }, _sum: { debit: true, credit: true } });
      const get = (code: string) => {
        const a = accs.find((x) => x.code === code)!;
        const s = sums.find((x) => x.accountId === a.id);
        return code.endsWith("OUT") ? n(s?._sum.credit) - n(s?._sum.debit) : n(s?._sum.debit) - n(s?._sum.credit);
      };
      const rows = (["IGST", "CGST", "SGST"] as const).map((t) => ({ tax: t, output: r2(get(`${t}_OUT`)), input: r2(get(`${t}_IN`)), payable: r2(get(`${t}_OUT`) - get(`${t}_IN`)) }));
      return { columns: [{ key: "tax", label: "Tax" }, { key: "output", label: "Output tax (3.1)", align: "right", fmt: "money" }, { key: "input", label: "ITC (4)", align: "right", fmt: "money" }, { key: "payable", label: "Net payable", align: "right", fmt: "money" }], rows, totals: totalsOf(rows, ["output", "input", "payable"]) };
    },
  },

  // ───── Sales & purchase registers ─────
  { slug: "sale-register", title: "Sale register", group: "Sales", perm: "reports.view", desc: "All sale bills with weights, tax and payment.", run: (f) => voucherRegister(["SALE"], f) },
  { slug: "sale-return-register", title: "Sale return register", group: "Sales", perm: "reports.view", desc: "Returns accepted from customers.", run: (f) => voucherRegister(["SALE_RETURN"], f) },
  { slug: "quotation-register", title: "Quotation register", group: "Sales", perm: "reports.view", desc: "Estimates given to customers.", run: (f) => voucherRegister(["QUOTATION"], f) },
  { slug: "purchase-register", title: "Purchase register", group: "Purchase", perm: "reports.view", desc: "Supplier bills punched in, with GST input.", run: (f) => voucherRegister(["PURCHASE"], f) },
  { slug: "purchase-return-register", title: "Purchase return register", group: "Purchase", perm: "reports.view", desc: "Goods returned to suppliers.", run: (f) => voucherRegister(["PURCHASE_RETURN"], f) },
  {
    slug: "sale-detail", title: "Sale detail (item-wise)", group: "Sales", perm: "reports.view", desc: "Every piece sold with weights, labour, diamond value and amount.",
    run: async (f) => {
      const items = await db.voucherItem.findMany({ where: { voucher: { type: "SALE", date: inRange(f), ...posted, ...(f.locationId && { locationId: f.locationId }) } }, include: { voucher: { include: { account: true, createdBy: true } }, item: true }, orderBy: { voucher: { date: "asc" } } });
      const rows = items.map((i) => ({ date: i.voucher.date, number: i.voucher.number, _href: `/erp/vouchers/${i.voucherId}`, tag: i.item?.tagNumber ?? "", item: i.description, purity: i.purity, gross: n(i.grossWeight), net: n(i.netWeight), dia: n(i.diamondCts), metal: n(i.metalValue), labour: n(i.labourAmount), dv: r2(n(i.diamondValue) + n(i.stoneValue)), amount: n(i.amount), staff: i.voucher.createdBy.name }));
      return { columns: [{ key: "date", label: "Date", fmt: "date" }, { key: "number", label: "Bill" }, { key: "tag", label: "Tag" }, { key: "item", label: "Item" }, { key: "purity", label: "Purity" }, { key: "gross", label: "Gross", align: "right", fmt: "wt" }, { key: "net", label: "Net", align: "right", fmt: "wt" }, { key: "dia", label: "Dia ct", align: "right", fmt: "ct" }, { key: "metal", label: "Metal", align: "right", fmt: "money" }, { key: "labour", label: "Labour", align: "right", fmt: "money" }, { key: "dv", label: "Dia/Stn", align: "right", fmt: "money" }, { key: "amount", label: "Amount", align: "right", fmt: "money" }, { key: "staff", label: "Sales person" }], rows, totals: totalsOf(rows, ["gross", "net", "dia", "metal", "labour", "dv", "amount"]) };
    },
  },
  {
    slug: "sales-by-store", title: "Sales by store & channel", group: "Sales", perm: "reports.view", desc: "Store bills and online orders side by side.",
    run: async (f) => {
      const [vs, online, locs] = await Promise.all([
        db.voucher.groupBy({ by: ["locationId"], where: { type: "SALE", date: inRange(f), ...posted }, _sum: { total: true, taxable: true }, _count: true }),
        db.order.aggregate({ where: { createdAt: inRange(f), paymentStatus: "PAID" }, _sum: { total: true, subtotal: true }, _count: true }),
        db.location.findMany(),
      ]);
      const rows = [...vs.map((v) => ({ channel: "Store", site: locs.find((l) => l.id === v.locationId)?.name ?? "", bills: v._count, taxable: n(v._sum.taxable), total: n(v._sum.total) })), { channel: "Online", site: "Website", bills: online._count, taxable: n(online._sum.subtotal), total: n(online._sum.total) }];
      return { columns: [{ key: "channel", label: "Channel" }, { key: "site", label: "Site" }, { key: "bills", label: "Bills", align: "right" }, { key: "taxable", label: "Taxable", align: "right", fmt: "money" }, { key: "total", label: "Total", align: "right", fmt: "money" }], rows, totals: totalsOf(rows, ["bills", "taxable", "total"]) };
    },
  },
  {
    slug: "wt-wise-sale", title: "Weight-wise sale", group: "Sales", perm: "reports.view", desc: "Sold weight and value by category and purity.",
    run: async (f) => {
      const items = await db.voucherItem.findMany({ where: { voucher: { type: "SALE", date: inRange(f), ...posted } }, include: { item: { include: { variant: { include: { product: { include: { category: true } } } } } } } });
      const map = new Map<string, { category: string; purity: string; pcs: number; gross: number; net: number; dia: number; amount: number }>();
      for (const i of items) {
        const cat = i.item?.variant.product.category.name ?? "Other";
        const k = `${cat}|${i.purity}`;
        const m = map.get(k) ?? { category: cat, purity: i.purity ?? "", pcs: 0, gross: 0, net: 0, dia: 0, amount: 0 };
        m.pcs += i.pcs; m.gross += n(i.grossWeight); m.net += n(i.netWeight); m.dia += n(i.diamondCts); m.amount += n(i.amount);
        map.set(k, m);
      }
      const rows = [...map.values()];
      return { columns: [{ key: "category", label: "Category" }, { key: "purity", label: "Purity" }, { key: "pcs", label: "Pcs", align: "right" }, { key: "gross", label: "Gross", align: "right", fmt: "wt" }, { key: "net", label: "Net", align: "right", fmt: "wt" }, { key: "dia", label: "Dia ct", align: "right", fmt: "ct" }, { key: "amount", label: "Amount", align: "right", fmt: "money" }], rows, totals: totalsOf(rows, ["pcs", "gross", "net", "dia", "amount"]) };
    },
  },
  {
    slug: "tag-profit", title: "Tag profit", group: "Sales", perm: "finance.reports", desc: "Sale value vs cost for each piece sold.",
    run: async (f) => {
      const items = await db.voucherItem.findMany({ where: { itemId: { not: null }, voucher: { type: "SALE", date: inRange(f), ...posted } }, include: { item: true, voucher: true } });
      const rows = items.map((i) => {
        const cost = n(i.item?.costPrice);
        const sale = n(i.amount);
        return { date: i.voucher.date, number: i.voucher.number, _href: `/erp/vouchers/${i.voucherId}`, tag: i.item?.tagNumber, item: i.description, cost, sale, profit: r2(sale - cost), margin: sale ? r2(((sale - cost) / sale) * 100) : 0 };
      });
      return { columns: [{ key: "date", label: "Date", fmt: "date" }, { key: "number", label: "Bill" }, { key: "tag", label: "Tag" }, { key: "item", label: "Item" }, { key: "cost", label: "Cost", align: "right", fmt: "money" }, { key: "sale", label: "Sale", align: "right", fmt: "money" }, { key: "profit", label: "Profit", align: "right", fmt: "money" }, { key: "margin", label: "Margin %", align: "right", fmt: "num" }], rows, totals: totalsOf(rows, ["cost", "sale", "profit"]) };
    },
  },

  // ───── Stock ─────
  {
    slug: "item-wise-stock", title: "Item-wise stock summary", group: "Stock", perm: "reports.view", desc: "Pieces, weights and value in hand by category and purity, per site.",
    run: async (f) => {
      const items = await db.inventoryItem.findMany({ where: { status: { in: ["IN_STOCK", "RESERVED", "IN_TRANSIT", "ON_APPROVAL"] }, ...(f.locationId && { locationId: f.locationId }) }, include: { location: true, variant: { include: { product: { include: { category: true } } } } } });
      const map = new Map<string, { site: string; category: string; purity: string; pcs: number; gross: number; net: number; dia: number; cost: number }>();
      for (const i of items) {
        const k = `${i.location.name}|${i.variant.product.category.name}|${i.variant.product.purity}`;
        const m = map.get(k) ?? { site: i.location.name, category: i.variant.product.category.name, purity: i.variant.product.purity, pcs: 0, gross: 0, net: 0, dia: 0, cost: 0 };
        m.pcs++; m.gross += n(i.grossWeight); m.net += n(i.netWeight); m.dia += n(i.diamondCts); m.cost += n(i.costPrice);
        map.set(k, m);
      }
      const rows = [...map.values()].sort((a, b) => a.site.localeCompare(b.site) || a.category.localeCompare(b.category));
      return { columns: [{ key: "site", label: "Site" }, { key: "category", label: "Item" }, { key: "purity", label: "Purity" }, { key: "pcs", label: "Pcs", align: "right" }, { key: "gross", label: "Gross", align: "right", fmt: "wt" }, { key: "net", label: "Net", align: "right", fmt: "wt" }, { key: "dia", label: "Dia ct", align: "right", fmt: "ct" }, { key: "cost", label: "Cost value", align: "right", fmt: "money" }], rows, totals: totalsOf(rows, ["pcs", "gross", "net", "dia", "cost"]) };
    },
  },
  {
    slug: "age-wise-stock", title: "Age-wise stock", group: "Stock", perm: "reports.view", desc: "How long pieces have been in stock (slow-moving analysis).",
    run: async (f) => {
      const items = await db.inventoryItem.findMany({ where: { status: "IN_STOCK", ...(f.locationId && { locationId: f.locationId }) }, include: { location: true, variant: { include: { product: true } } }, orderBy: { receivedAt: "asc" } });
      const bucket = (d: number) => (d <= 30 ? "0-30" : d <= 90 ? "31-90" : d <= 180 ? "91-180" : d <= 365 ? "181-365" : "365+");
      const rows = items.map((i) => ({ tag: i.tagNumber, _href: `/erp/tag-query?tag=${i.tagNumber}`, item: i.variant.product.name, site: i.location.name, received: i.receivedAt, days: days(i.receivedAt), bucket: bucket(days(i.receivedAt)), gross: n(i.grossWeight), cost: n(i.costPrice) }));
      return { columns: [{ key: "tag", label: "Tag" }, { key: "item", label: "Item" }, { key: "site", label: "Site" }, { key: "received", label: "Received", fmt: "date" }, { key: "days", label: "Days", align: "right" }, { key: "bucket", label: "Age" }, { key: "gross", label: "Gross", align: "right", fmt: "wt" }, { key: "cost", label: "Cost", align: "right", fmt: "money" }], rows, totals: totalsOf(rows, ["gross", "cost"]) };
    },
  },
  {
    slug: "supplier-age-wise-stock", title: "Supplier age-wise stock", group: "Stock", perm: "reports.view", desc: "Stock in hand grouped by supplier and age.",
    run: async (f) => {
      const items = await db.inventoryItem.findMany({ where: { status: "IN_STOCK", ...(f.locationId && { locationId: f.locationId }) }, include: { supplier: true } });
      const map = new Map<string, { supplier: string; owned: string; pcs: number; gross: number; cost: number; d30: number; d90: number; old: number }>();
      for (const i of items) {
        const k = `${i.supplier?.name ?? "In-house / opening"}|${i.owned}`;
        const m = map.get(k) ?? { supplier: i.supplier?.name ?? "In-house / opening", owned: i.owned ? "Own" : "Consignment", pcs: 0, gross: 0, cost: 0, d30: 0, d90: 0, old: 0 };
        const d = days(i.receivedAt);
        m.pcs++; m.gross += n(i.grossWeight); m.cost += n(i.costPrice);
        if (d <= 30) m.d30++; else if (d <= 90) m.d90++; else m.old++;
        map.set(k, m);
      }
      const rows = [...map.values()];
      return { columns: [{ key: "supplier", label: "Supplier" }, { key: "owned", label: "Ownership" }, { key: "pcs", label: "Pcs", align: "right" }, { key: "d30", label: "≤30d", align: "right" }, { key: "d90", label: "31-90d", align: "right" }, { key: "old", label: ">90d", align: "right" }, { key: "gross", label: "Gross", align: "right", fmt: "wt" }, { key: "cost", label: "Cost", align: "right", fmt: "money" }], rows, totals: totalsOf(rows, ["pcs", "gross", "cost"]) };
    },
  },
  {
    slug: "wt-range-stock", title: "Weight-range stock", group: "Stock", perm: "reports.view", desc: "Pieces in stock by gross-weight band.",
    run: async (f) => {
      const items = await db.inventoryItem.findMany({ where: { status: "IN_STOCK", ...(f.locationId && { locationId: f.locationId }) }, include: { variant: { include: { product: { include: { category: true } } } } } });
      const bands = [[0, 2], [2, 5], [5, 10], [10, 20], [20, 50], [50, 9999]];
      const rows = bands.map(([a, b]) => {
        const sel = items.filter((i) => n(i.grossWeight) >= a && n(i.grossWeight) < b);
        return { band: b === 9999 ? `${a} g +` : `${a} – ${b} g`, pcs: sel.length, gross: r3(sel.reduce((s, i) => s + n(i.grossWeight), 0)), categories: [...new Set(sel.map((i) => i.variant.product.category.name))].join(", ") };
      });
      return { columns: [{ key: "band", label: "Weight range" }, { key: "pcs", label: "Pcs", align: "right" }, { key: "gross", label: "Gross", align: "right", fmt: "wt" }, { key: "categories", label: "Items" }], rows, totals: totalsOf(rows, ["pcs", "gross"]) };
    },
  },
  {
    slug: "quality-wt-wise-stock", title: "Quality-wise diamond stock", group: "Stock", perm: "reports.view", desc: "Diamond carats in stock by colour / clarity.",
    run: async (f) => {
      const items = await db.inventoryItem.findMany({ where: { status: "IN_STOCK", ...(f.locationId && { locationId: f.locationId }) }, include: { variant: { include: { stones: true } } } });
      const map = new Map<string, { quality: string; pcs: number; cts: number; value: number }>();
      for (const i of items) for (const s of i.variant.stones.filter((x) => x.type === "DIAMOND")) {
        const q = i.diamondQuality ?? `${s.color ?? "?"} / ${s.clarity ?? "?"}`;
        const m = map.get(q) ?? { quality: q, pcs: 0, cts: 0, value: 0 };
        m.pcs++; m.cts += n(s.caratWeight); m.value += n(s.caratWeight) * n(s.ratePerCarat);
        map.set(q, m);
      }
      const rows = [...map.values()].map((m) => ({ ...m, cts: r3(m.cts), value: r2(m.value) }));
      return { columns: [{ key: "quality", label: "Colour / clarity" }, { key: "pcs", label: "Pieces", align: "right" }, { key: "cts", label: "Carats", align: "right", fmt: "ct" }, { key: "value", label: "Value", align: "right", fmt: "money" }], rows, totals: totalsOf(rows, ["pcs", "cts", "value"]) };
    },
  },
  {
    slug: "stock-movement", title: "Stock movement history", group: "Stock", perm: "reports.view", desc: "Every tag movement (receipt, transfer, sale, issue…) in the period.",
    run: async (f) => {
      const ms = await db.stockMovement.findMany({ where: { createdAt: inRange(f), ...(f.q && { item: { tagNumber: { contains: f.q.toUpperCase() } } }) }, include: { item: true, fromLocation: true, toLocation: true, user: true }, orderBy: { createdAt: "desc" }, take: 1000 });
      const rows = ms.map((m) => ({ date: m.createdAt, tag: m.item.tagNumber, _href: `/erp/tag-query?tag=${m.item.tagNumber}`, type: m.type, from: m.fromLocation?.name ?? "", to: m.toLocation?.name ?? "", status: m.statusAfter, ref: m.reference ?? "", user: m.user?.name ?? "" }));
      return { columns: [{ key: "date", label: "Date", fmt: "date" }, { key: "tag", label: "Tag" }, { key: "type", label: "Movement" }, { key: "from", label: "From" }, { key: "to", label: "To" }, { key: "status", label: "Status after" }, { key: "ref", label: "Reference" }, { key: "user", label: "By" }], rows };
    },
  },
  {
    slug: "raw-material-stock", title: "Raw material stock", group: "Stock", perm: "reports.view", desc: "Metal, diamonds, stones, findings and packaging in hand with value.",
    run: async () => {
      const rs = await db.rawMaterialStock.findMany({ include: { rawMaterial: true, location: true }, orderBy: { rawMaterial: { code: "asc" } } });
      const rows = rs.map((r) => ({ code: r.rawMaterial.code, _href: `/erp/raw-materials/${r.rawMaterialId}`, name: r.rawMaterial.name, type: r.rawMaterial.type, site: r.location.name, qty: n(r.quantity), unit: r.rawMaterial.unit, rate: n(r.rawMaterial.rate), value: r2(n(r.quantity) * n(r.rawMaterial.rate)), low: n(r.quantity) < n(r.rawMaterial.reorderLevel) ? "Below reorder" : "" }));
      return { columns: [{ key: "code", label: "Code" }, { key: "name", label: "Material" }, { key: "type", label: "Type" }, { key: "site", label: "Site" }, { key: "qty", label: "Qty", align: "right", fmt: "wt" }, { key: "unit", label: "Unit" }, { key: "rate", label: "Avg rate", align: "right", fmt: "money" }, { key: "value", label: "Value", align: "right", fmt: "money" }, { key: "low", label: "Alert" }], rows, totals: totalsOf(rows, ["value"]) };
    },
  },
  {
    slug: "stock-valuation", title: "Stock valuation (today's rate)", group: "Stock", perm: "finance.reports", desc: "Finished stock at cost vs at today's metal rate.",
    run: async (f) => {
      const [items, rates] = await Promise.all([db.inventoryItem.findMany({ where: { status: { in: ["IN_STOCK", "ON_APPROVAL", "IN_TRANSIT", "RESERVED"] }, owned: true, ...(f.locationId && { locationId: f.locationId }) }, include: { location: true, variant: { include: { product: true, stones: true } } } }), currentRates()]);
      const map = new Map<string, { site: string; pcs: number; net: number; cost: number; metalToday: number; stones: number }>();
      for (const i of items) {
        const m = map.get(i.location.name) ?? { site: i.location.name, pcs: 0, net: 0, cost: 0, metalToday: 0, stones: 0 };
        m.pcs++; m.net += n(i.netWeight); m.cost += n(i.costPrice);
        m.metalToday += n(i.netWeight) * (rates.get(`${i.variant.product.metalType}|${i.variant.product.purity}`) ?? 0);
        m.stones += i.variant.stones.reduce((s, x) => s + n(x.caratWeight) * n(x.ratePerCarat), 0);
        map.set(i.location.name, m);
      }
      const rows = [...map.values()].map((m) => ({ ...m, net: r3(m.net), cost: r2(m.cost), metalToday: r2(m.metalToday), stones: r2(m.stones), market: r2(m.metalToday + m.stones) }));
      return { columns: [{ key: "site", label: "Site" }, { key: "pcs", label: "Pcs", align: "right" }, { key: "net", label: "Net wt", align: "right", fmt: "wt" }, { key: "cost", label: "At cost", align: "right", fmt: "money" }, { key: "metalToday", label: "Metal @ today", align: "right", fmt: "money" }, { key: "stones", label: "Stones", align: "right", fmt: "money" }, { key: "market", label: "Market value (ex-labour)", align: "right", fmt: "money" }], rows, totals: totalsOf(rows, ["pcs", "net", "cost", "metalToday", "stones", "market"]) };
    },
  },

  // ───── Karigar & production ─────
  {
    slug: "karigar-balance", title: "Karigar metal & labour balance", group: "Karigar", perm: "reports.view", desc: "Fine metal held by each karigar and labour payable.",
    run: async () => {
      const ks = await db.account.findMany({ where: { kind: "KARIGAR" } });
      const bal = await balances(ks.map((k) => k.id));
      const jobs = await db.jobCard.groupBy({ by: ["karigarId"], where: { status: { in: ["PLANNED", "MATERIAL_ISSUED", "IN_PROCESS"] } }, _count: true });
      const rows = ks.map((k) => ({ karigar: k.name, _href: `/erp/accounts/${k.id}`, fine: r3(bal.get(k.id)?.fine ?? 0), labour: r2(-(bal.get(k.id)?.amount ?? 0)), openJobs: jobs.find((j) => j.karigarId === k.id)?._count ?? 0 }));
      return { columns: [{ key: "karigar", label: "Karigar" }, { key: "fine", label: "Fine metal with karigar (g)", align: "right", fmt: "wt" }, { key: "labour", label: "Labour payable", align: "right", fmt: "money" }, { key: "openJobs", label: "Open jobs", align: "right" }], rows, totals: totalsOf(rows, ["fine", "labour", "openJobs"]) };
    },
  },
  {
    slug: "job-card-status", title: "Job card status", group: "Karigar", perm: "reports.view", desc: "Production jobs with due dates, issued vs received metal and loss.",
    run: async () => {
      const js = await db.jobCard.findMany({ include: { karigar: true, materials: true, receipts: true, design: true, product: true }, orderBy: { createdAt: "desc" } });
      const rows = js.map((j) => {
        const issued = j.materials.filter((m) => m.direction === "ISSUE").reduce((s, m) => s + n(m.fineWeight), 0) - j.materials.filter((m) => m.direction === "RETURN").reduce((s, m) => s + n(m.fineWeight), 0);
        const recFine = j.receipts.reduce((s, r) => s + n(r.fineWeight), 0);
        return { job: j.jobNo, _href: `/erp/job-cards/${j.id}`, item: j.product?.name ?? j.design?.name ?? "", karigar: j.karigar.name, qty: j.quantity, received: j.receipts.reduce((s, r) => s + r.pcs, 0), due: j.dueDate ?? "", status: j.status, issued: r3(issued), recFine: r3(recFine), loss: r3(j.receipts.reduce((s, r) => s + n(r.lossWeight), 0)), overdue: j.dueDate && j.dueDate < new Date() && !["COMPLETED", "CANCELLED", "RECEIVED"].includes(j.status) ? "Overdue" : "" };
      });
      return { columns: [{ key: "job", label: "Job" }, { key: "item", label: "Item" }, { key: "karigar", label: "Karigar" }, { key: "qty", label: "Qty", align: "right" }, { key: "received", label: "Recd", align: "right" }, { key: "due", label: "Due", fmt: "date" }, { key: "status", label: "Status" }, { key: "issued", label: "Fine issued", align: "right", fmt: "wt" }, { key: "recFine", label: "Fine recd", align: "right", fmt: "wt" }, { key: "loss", label: "Loss", align: "right", fmt: "wt" }, { key: "overdue", label: "" }], rows };
    },
  },

  // ───── Store services ─────
  {
    slug: "order-register", title: "Sales order register", group: "Services", perm: "reports.view", desc: "Customer orders by type with advance and delivery status.",
    run: async (f) => {
      const os = await db.salesOrder.findMany({ where: { orderDate: inRange(f) }, include: { account: true, location: true }, orderBy: { orderDate: "desc" } });
      const rows = os.map((o) => ({ date: o.orderDate, no: o.orderNo, _href: `/erp/sales-orders/${o.id}`, type: o.type, customer: o.account.name, site: o.location.name, delivery: o.deliveryDate ?? "", status: o.status, estimate: n(o.estimate), advance: n(o.advance) }));
      return { columns: [{ key: "date", label: "Date", fmt: "date" }, { key: "no", label: "Order" }, { key: "type", label: "Type" }, { key: "customer", label: "Customer" }, { key: "site", label: "Site" }, { key: "delivery", label: "Delivery", fmt: "date" }, { key: "status", label: "Status" }, { key: "estimate", label: "Estimate", align: "right", fmt: "money" }, { key: "advance", label: "Advance", align: "right", fmt: "money" }], rows, totals: totalsOf(rows, ["estimate", "advance"]) };
    },
  },
  {
    slug: "repair-register", title: "Repair register", group: "Services", perm: "reports.view", desc: "Repairs received, pending and delivered.",
    run: async (f) => {
      const rs = await db.repair.findMany({ where: { createdAt: inRange(f) }, include: { account: true, location: true }, orderBy: { createdAt: "desc" } });
      const rows = rs.map((r) => ({ date: r.createdAt, no: r.repairNo, _href: `/erp/repairs/${r.id}`, customer: r.account.name, item: r.itemName, site: r.location.name, wtIn: n(r.grossWeightIn), promised: r.promisedDate ?? "", status: r.status, charge: n(r.charge ?? r.estimate) }));
      return { columns: [{ key: "date", label: "Date", fmt: "date" }, { key: "no", label: "Repair" }, { key: "customer", label: "Customer" }, { key: "item", label: "Item" }, { key: "site", label: "Site" }, { key: "wtIn", label: "Wt in", align: "right", fmt: "wt" }, { key: "promised", label: "Promised", fmt: "date" }, { key: "status", label: "Status" }, { key: "charge", label: "Charge", align: "right", fmt: "money" }], rows, totals: totalsOf(rows, ["charge"]) };
    },
  },
  {
    slug: "exchange-register", title: "Exchange & buyback register", group: "Services", perm: "reports.view", desc: "Old gold / lifetime exchange valuations.",
    run: async (f) => {
      const xs = await db.exchange.findMany({ where: { createdAt: inRange(f) }, include: { account: true }, orderBy: { createdAt: "desc" } });
      const rows = xs.map((x) => ({ date: x.createdAt, no: x.exchangeNo, _href: `/erp/exchange/${x.id}`, kind: x.kind.replace("_", " "), customer: x.account.name, gross: n(x.grossWeight), fine: n(x.fineWeight), dia: n(x.diamondCts), value: n(x.finalValue), status: x.status }));
      return { columns: [{ key: "date", label: "Date", fmt: "date" }, { key: "no", label: "No." }, { key: "kind", label: "Kind" }, { key: "customer", label: "Customer" }, { key: "gross", label: "Gross", align: "right", fmt: "wt" }, { key: "fine", label: "Fine", align: "right", fmt: "wt" }, { key: "dia", label: "Dia ct", align: "right", fmt: "ct" }, { key: "value", label: "Value", align: "right", fmt: "money" }, { key: "status", label: "Status" }], rows, totals: totalsOf(rows, ["gross", "fine", "value"]) };
    },
  },
  {
    slug: "refund-register", title: "Refund register", group: "Services", perm: "reports.view", desc: "Refund requests and their approval / payment status.",
    run: async (f) => {
      const rs = await db.refund.findMany({ where: { createdAt: inRange(f) }, include: { account: true }, orderBy: { createdAt: "desc" } });
      const rows = rs.map((r) => ({ date: r.createdAt, no: r.refundNo, customer: r.account?.name ?? "", source: r.sourceRef, reason: r.reason, mode: r.mode, amount: n(r.amount), status: r.status }));
      return { columns: [{ key: "date", label: "Date", fmt: "date" }, { key: "no", label: "Refund" }, { key: "customer", label: "Customer" }, { key: "source", label: "Against" }, { key: "reason", label: "Reason" }, { key: "mode", label: "Mode" }, { key: "amount", label: "Amount", align: "right", fmt: "money" }, { key: "status", label: "Status" }], rows, totals: totalsOf(rows, ["amount"]) };
    },
  },
  {
    slug: "consignment-outstanding", title: "Consignment outstanding", group: "Services", perm: "reports.view", desc: "Pieces out on approval and consignment goods held, with due dates.",
    run: async () => {
      const lines = await db.voucherItem.findMany({ where: { lineStatus: "OPEN", voucher: { status: "POSTED", OR: [{ type: "ISSUE", purpose: "APPROVAL" }, { type: "RECEIVE", purpose: "CONSIGNMENT" }] } }, include: { voucher: { include: { account: true } }, item: true } });
      const rows = lines.filter((l) => l.item && (l.voucher.type === "ISSUE" ? l.item.status === "ON_APPROVAL" : l.item.status === "IN_STOCK")).map((l) => ({ direction: l.voucher.type === "ISSUE" ? "Sent on approval" : "Received on consignment", party: l.voucher.account?.name ?? "", number: l.voucher.number, _href: `/erp/vouchers/${l.voucherId}`, date: l.voucher.date, due: l.voucher.dueDate ?? "", tag: l.item?.tagNumber, item: l.description, gross: n(l.grossWeight), value: n(l.amount), overdue: l.voucher.dueDate && l.voucher.dueDate < new Date() ? "Overdue" : "" }));
      return { columns: [{ key: "direction", label: "Direction" }, { key: "party", label: "Party" }, { key: "number", label: "Voucher" }, { key: "date", label: "Date", fmt: "date" }, { key: "due", label: "Due", fmt: "date" }, { key: "tag", label: "Tag" }, { key: "item", label: "Item" }, { key: "gross", label: "Gross", align: "right", fmt: "wt" }, { key: "value", label: "Value", align: "right", fmt: "money" }, { key: "overdue", label: "" }], rows, totals: totalsOf(rows, ["gross", "value"]) };
    },
  },
  {
    slug: "customer-events", title: "Birthdays & anniversaries", group: "CRM", perm: "crm.manage", desc: "Customers with a birthday or anniversary in the next 30 days.",
    run: async () => {
      const accs = await db.account.findMany({ where: { kind: "CUSTOMER", OR: [{ dob: { not: null } }, { anniversary: { not: null } }] } });
      const now = new Date();
      const within = (d: Date | null) => {
        if (!d) return null;
        const next = new Date(now.getFullYear(), d.getMonth(), d.getDate());
        if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) next.setFullYear(now.getFullYear() + 1);
        const diff = Math.round((next.getTime() - now.getTime()) / 86400_000);
        return diff <= 30 ? { next, diff } : null;
      };
      const rows = accs.flatMap((a) => [["Birthday", within(a.dob)], ["Anniversary", within(a.anniversary)]].filter(([, w]) => w).map(([k, w]) => ({ event: k, customer: a.name, _href: `/erp/accounts/${a.id}`, mobile: a.mobile ?? "", on: (w as { next: Date }).next, inDays: (w as { diff: number }).diff, segment: a.segment ?? "" }))).sort((a, b) => a.inDays - b.inDays);
      return { columns: [{ key: "event", label: "Event" }, { key: "customer", label: "Customer" }, { key: "mobile", label: "Mobile" }, { key: "segment", label: "Segment" }, { key: "on", label: "Date", fmt: "date" }, { key: "inDays", label: "In days", align: "right" }], rows };
    },
  },
];

export const reportBySlug = (slug: string) => REPORTS.find((r) => r.slug === slug);

export function parseFilters(sp: Record<string, string | string[] | undefined>, fyStart: Date): Filters {
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  return {
    from: s("from") ? new Date(s("from")) : fyStart,
    to: s("to") ? new Date(`${s("to")}T23:59:59`) : new Date(),
    locationId: s("site") || undefined,
    q: s("q") || undefined,
  };
}

export function cell(v: unknown, fmt?: Col["fmt"]) {
  if (v === null || v === undefined || v === "") return "";
  switch (fmt) {
    case "money": return n(v) ? n(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "";
    case "wt": return n(v) ? n(v).toFixed(3) : "";
    case "ct": return n(v) ? n(v).toFixed(3) : "";
    case "num": return n(v).toFixed(2);
    case "drcr": return `${Math.abs(n(v)).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${n(v) >= 0 ? "Dr" : "Cr"}`;
    case "date": return v instanceof Date ? v.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : String(v);
    default: return String(v);
  }
}

export type { Prisma };
