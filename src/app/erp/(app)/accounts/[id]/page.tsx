import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { VOUCHER_LABEL, drcr, n } from "@/lib/erp";
import { date, money } from "@/lib/format";
import { AccountForm } from "@/components/account-form";
import { PageHeader, Section, Stat } from "@/components/ui";
import { Suspense } from "react";
import { AccountActivity } from "@/components/erp/related";
import { updateAccount } from "../../account-actions";

export default async function AccountPage({ params, searchParams }: PageProps<"/erp/accounts/[id]">) {
  const user = await requireStaff("accounts.view");
  const { id } = await params;
  const sp = await searchParams;
  const a = await db.account.findUnique({ where: { id }, include: { group: true } });
  if (!a) notFound();
  const from = typeof sp.from === "string" && sp.from ? new Date(sp.from) : undefined;
  const to = typeof sp.to === "string" && sp.to ? new Date(`${sp.to}T23:59:59`) : undefined;

  const posted = { voucher: { status: "POSTED" as const } };
  const [before, entries, groups, sales] = await Promise.all([
    from ? db.ledgerEntry.aggregate({ where: { accountId: id, ...posted, date: { lt: from } }, _sum: { debit: true, credit: true, fineDebit: true, fineCredit: true } }) : null,
    db.ledgerEntry.findMany({
      where: { accountId: id, ...posted, ...((from || to) && { date: { gte: from, lte: to } }) },
      include: { voucher: true },
      orderBy: [{ date: "asc" }, { voucher: { createdAt: "asc" } }],
      take: 1000,
    }),
    db.accountGroup.findMany({ orderBy: { name: "asc" } }),
    db.voucher.aggregate({ where: { accountId: id, type: "SALE", status: "POSTED" }, _sum: { total: true }, _count: true }),
  ]);
  const opening = n(a.openingBalance) + (before ? n(before._sum.debit) - n(before._sum.credit) : 0);
  const openingFine = n(a.openingFine) + (before ? n(before._sum.fineDebit) - n(before._sum.fineCredit) : 0);
  const showFine = a.kind === "KARIGAR" || a.kind === "SUPPLIER" || entries.some((e) => n(e.fineDebit) || n(e.fineCredit));
  const rows = entries.reduce<{ e: (typeof entries)[number]; run: number; fine: number }[]>((acc, e) => {
    const prev = acc.at(-1);
    acc.push({ e, run: (prev?.run ?? opening) + n(e.debit) - n(e.credit), fine: (prev?.fine ?? openingFine) + n(e.fineDebit) - n(e.fineCredit) });
    return acc;
  }, []);
  const run = rows.at(-1)?.run ?? opening;
  const fine = rows.at(-1)?.fine ?? openingFine;

  return (
    <div className="space-y-6">
      <PageHeader title={a.name} subtitle={`${a.group.name} · A/c ${a.acNo}${a.code ? " · system account" : ""}`} back={{ href: "/erp/accounts", label: "Accounts" }}
        actions={
          <>
            {a.kind === "CUSTOMER" && user.permissions.has("vouchers.create") && <Link className="btn-primary btn-sm" href={`/erp/vouchers/new?type=SALE&account=${a.id}`}>New sale</Link>}
            {a.kind === "CUSTOMER" && user.permissions.has("salesorders.manage") && <Link className="btn-outline btn-sm" href={`/erp/sales-orders/new?account=${a.id}`}>New order</Link>}
            {(a.kind === "SUPPLIER" || a.kind === "KARIGAR") && user.permissions.has("vouchers.create") && <Link className="btn-primary btn-sm" href={`/erp/vouchers/new?type=PURCHASE&account=${a.id}`}>New purchase</Link>}
            {a.kind === "KARIGAR" && user.permissions.has("vouchers.create") && <Link className="btn-outline btn-sm" href={`/erp/vouchers/new?type=ISSUE&purpose=JOB_WORK&account=${a.id}`}>Issue metal</Link>}
            {user.permissions.has("vouchers.create") && (<><Link className="btn-outline btn-sm" href="/erp/vouchers/new?type=RECEIPT">Receipt</Link><Link className="btn-outline btn-sm" href="/erp/vouchers/new?type=PAYMENT">Payment</Link></>)}
          </>
        } />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Closing balance" value={drcr(run)} />
        {showFine && <Stat label="Fine metal balance" value={`${fine.toFixed(3)} g`} hint={fine > 0 ? "Owes us metal" : fine < 0 ? "We owe metal" : "Settled"} />}
        {a.kind === "CUSTOMER" && <Stat label="Lifetime purchases" value={money(sales._sum.total)} hint={`${sales._count} bills`} />}
        {a.kind === "CUSTOMER" && <Stat label="Loyalty points" value={String(a.loyaltyPoints)} />}
      </div>

      <Suspense fallback={null}>
        <div className="grid gap-4 lg:grid-cols-2 [&>*:last-child:nth-child(odd)]:lg:col-span-2">
          <AccountActivity accountId={a.id} kind={a.kind} />
        </div>
      </Suspense>

      <Section title="Ledger statement">
        <form className="mb-3 flex flex-wrap items-end gap-2">
          <div><label className="field-label">From</label><input type="date" name="from" defaultValue={typeof sp.from === "string" ? sp.from : ""} className="input" /></div>
          <div><label className="field-label">To</label><input type="date" name="to" defaultValue={typeof sp.to === "string" ? sp.to : ""} className="input" /></div>
          <button className="btn-outline">Show</button>
        </form>
        <div className="overflow-x-auto">
          <table className="tbl text-sm">
            <thead><tr><th>Date</th><th>Voucher</th><th>Type</th><th>Narration</th><th className="text-right">Debit</th><th className="text-right">Credit</th><th className="text-right">Balance</th>{showFine && <><th className="text-right">Fine Dr</th><th className="text-right">Fine Cr</th><th className="text-right">Fine bal</th></>}</tr></thead>
            <tbody>
              <tr className="bg-cream/60"><td colSpan={6}>Opening balance</td><td className="text-right">{drcr(opening)}</td>{showFine && <td colSpan={3} />}</tr>
              {rows.map(({ e, run, fine }) => (
                <tr key={e.id}>
                  <td>{date(e.date)}</td>
                  <td><Link className="font-mono text-gold-700" href={`/erp/vouchers/${e.voucherId}`}>{e.voucher.number}</Link></td>
                  <td className="text-xs">{VOUCHER_LABEL[e.voucher.type]}</td>
                  <td className="text-muted">{e.narration ?? e.voucher.narration ?? ""}</td>
                  <td className="text-right">{n(e.debit) ? money(e.debit) : ""}</td>
                  <td className="text-right">{n(e.credit) ? money(e.credit) : ""}</td>
                  <td className="text-right tabular-nums">{drcr(run)}</td>
                  {showFine && <><td className="text-right">{n(e.fineDebit) ? n(e.fineDebit).toFixed(3) : ""}</td><td className="text-right">{n(e.fineCredit) ? n(e.fineCredit).toFixed(3) : ""}</td><td className="text-right">{fine.toFixed(3)}</td></>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      {user.permissions.has("accounts.manage") && (
        <Section title="Account details">
          <AccountForm action={updateAccount} groups={groups} a={a} />
        </Section>
      )}
    </div>
  );
}
