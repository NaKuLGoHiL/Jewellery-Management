import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { balances, drcr, n } from "@/lib/erp";
import { date, money } from "@/lib/format";
import { PageHeader, Stat } from "@/components/ui";
import { setCleared } from "../account-actions";

export const metadata = { title: "Bank reconciliation" };

export default async function BankReco({ searchParams }: PageProps<"/erp/bank-reconciliation">) {
  await requireStaff("finance.reports");
  const sp = await searchParams;
  const banks = await db.account.findMany({ where: { kind: "BANK" }, orderBy: { name: "asc" } });
  const bankId = typeof sp.bank === "string" ? sp.bank : banks[0]?.id;
  const show = sp.show === "all" ? "all" : "uncleared";
  const entries = bankId
    ? await db.ledgerEntry.findMany({ where: { accountId: bankId, voucher: { status: "POSTED" }, ...(show === "uncleared" && { clearedAt: null }) }, include: { voucher: { include: { account: true } } }, orderBy: { date: "asc" } })
    : [];
  const bal = bankId ? (await balances([bankId])).get(bankId)?.amount ?? 0 : 0;
  const uncleared = bankId ? await db.ledgerEntry.aggregate({ where: { accountId: bankId, clearedAt: null, voucher: { status: "POSTED" } }, _sum: { debit: true, credit: true } }) : null;
  const unDr = n(uncleared?._sum.debit);
  const unCr = n(uncleared?._sum.credit);
  const asPerBank = bal - unDr + unCr;

  return (
    <div className="space-y-5">
      <PageHeader title="Bank reconciliation" subtitle="Tick each entry with the date it appears on the bank statement." back={{ href: "/erp/reports", label: "Reports" }} />
      <form className="flex flex-wrap items-end gap-2">
        <div><label className="field-label">Bank</label><select name="bank" defaultValue={bankId} className="input">{banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
        <div><label className="field-label">Show</label><select name="show" defaultValue={show} className="input"><option value="uncleared">Uncleared only</option><option value="all">All entries</option></select></div>
        <button className="btn-outline">Show</button>
      </form>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Balance as per books" value={drcr(bal)} />
        <Stat label="Deposits not yet cleared" value={money(unDr)} />
        <Stat label="Payments not yet cleared" value={money(unCr)} />
        <Stat label="Expected bank statement balance" value={drcr(asPerBank)} />
      </div>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm">
          <thead><tr><th>Date</th><th>Voucher</th><th>Party</th><th>Cheque</th><th className="text-right">Deposit</th><th className="text-right">Withdrawal</th><th>Cleared on</th></tr></thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td>{date(e.date)}</td>
                <td><Link className="font-mono text-gold-700" href={`/erp/vouchers/${e.voucherId}`}>{e.voucher.number}</Link></td>
                <td>{e.voucher.account?.name ?? e.narration ?? ""}</td>
                <td>{e.voucher.chequeNo ?? ""}{e.voucher.pdc && " (PDC)"}</td>
                <td className="text-right">{n(e.debit) ? money(e.debit) : ""}</td>
                <td className="text-right">{n(e.credit) ? money(e.credit) : ""}</td>
                <td>
                  <form action={setCleared} className="flex gap-1">
                    <input type="hidden" name="entryId" value={e.id} />
                    <input type="date" name="clearedAt" defaultValue={e.clearedAt?.toISOString().slice(0, 10) ?? ""} className="input py-1" />
                    <button className="btn-outline btn-sm">Save</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
