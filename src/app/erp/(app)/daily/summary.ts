import "server-only";
import { db } from "@/lib/db";
import { n, r2 } from "@/lib/erp";

/** Daily Entry figures for one site: opening / closing cash and totals by voucher type. */
export async function dailySummary(locationId: string, day: Date) {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const end = new Date(start.getTime() + 86400_000 - 1);
  const cash = await db.account.findMany({ where: { kind: "CASH" }, select: { id: true, openingBalance: true } });
  const ids = cash.map((c) => c.id);
  const site = { voucher: { status: "POSTED" as const, OR: [{ locationId }, { locationId: null }] } };
  const [before, today, vouchers] = await Promise.all([
    db.ledgerEntry.aggregate({ where: { accountId: { in: ids }, date: { lt: start }, ...site }, _sum: { debit: true, credit: true } }),
    db.ledgerEntry.aggregate({ where: { accountId: { in: ids }, date: { gte: start, lte: end }, ...site }, _sum: { debit: true, credit: true } }),
    db.voucher.groupBy({ by: ["type"], where: { status: "POSTED", date: { gte: start, lte: end }, OR: [{ locationId }, { locationId: null }] }, _sum: { total: true }, _count: true }),
  ]);
  const openingCash = r2(cash.reduce((s, c) => s + n(c.openingBalance), 0) + n(before._sum.debit) - n(before._sum.credit));
  const cashIn = n(today._sum.debit);
  const cashOut = n(today._sum.credit);
  const byType: Record<string, number> = {};
  const counts: Record<string, number> = {};
  for (const v of vouchers) {
    byType[v.type] = n(v._sum.total);
    counts[v.type] = v._count;
  }
  return { openingCash, cashIn, cashOut, closingCash: r2(openingCash + cashIn - cashOut), byType, counts, start, end };
}
