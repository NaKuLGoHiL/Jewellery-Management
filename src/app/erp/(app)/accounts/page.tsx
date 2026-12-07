import Link from "next/link";
import type { AccountKind, Prisma } from "@prisma/client";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { balances, drcr } from "@/lib/erp";
import { Pager } from "@/components/erp/pager";
import { pageArgs } from "@/lib/paging";
import { Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Accounts" };
const KINDS: AccountKind[] = ["CUSTOMER", "SUPPLIER", "KARIGAR", "BANK", "CASH", "EXPENSE", "INCOME", "TAX", "GENERAL"];

export default async function Accounts({ searchParams }: PageProps<"/erp/accounts">) {
  const user = await requireStaff("accounts.view");
  const sp = await searchParams;
  const kind = KINDS.includes(sp.kind as AccountKind) ? (sp.kind as AccountKind) : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const where: Prisma.AccountWhereInput = {
    ...(kind && { kind }),
    ...(q && { OR: [{ name: { contains: q, mode: "insensitive" } }, { mobile: { contains: q } }, { phone: { contains: q } }, { code: { contains: q, mode: "insensitive" } }, { gstin: { contains: q, mode: "insensitive" } }, { city: { contains: q, mode: "insensitive" } }] }),
  };
  const pg = pageArgs(sp);
  const [accounts, count] = await Promise.all([
    db.account.findMany({ where, include: { group: { select: { name: true } } }, orderBy: { name: "asc" }, skip: pg.skip, take: pg.take }),
    db.account.count({ where }),
  ]);
  const bal = await balances(accounts.map((a) => a.id));

  return (
    <div>
      <PageHeader
        title="Accounts"
        subtitle="Customers, suppliers, karigars, banks and every ledger. Balances include all posted vouchers."
        actions={user.permissions.has("accounts.manage") && (<><Link href="/erp/account-groups" className="btn-outline">Groups</Link><Link href={`/erp/accounts/new${kind ? `?kind=${kind}` : ""}`} className="btn-primary">New account</Link></>)}
      />
      <div className="mb-3 flex flex-wrap gap-1.5">
        <Link href="/erp/accounts" className={`seg ${!kind ? "seg-on" : ""}`}>All</Link>
        {KINDS.map((k) => <Link key={k} href={`/erp/accounts?kind=${k}`} className={`seg ${kind === k ? "seg-on" : ""}`}>{k.toLowerCase()}</Link>)}
      </div>
      <form className="mb-4 flex gap-2">{kind && <input type="hidden" name="kind" value={kind} />}<input name="q" defaultValue={q} placeholder="Name, mobile, GSTIN or city" className="input max-w-md" /><button className="btn-outline">Search</button></form>
      {accounts.length === 0 ? <Empty>No accounts.</Empty> : (
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>A/c no.</th><th>Name</th><th>Group</th><th>Type</th><th>City</th><th>Mobile</th><th>GSTIN</th><th className="text-right">Balance</th><th className="text-right">Fine (g)</th></tr></thead>
            <tbody>
              {accounts.map((a) => {
                const b = bal.get(a.id);
                return (
                  <tr key={a.id} className={a.active ? "" : "opacity-50"}>
                    <td className="font-mono text-xs">{a.acNo}</td>
                    <td><Link className="font-medium text-gold-700 hover:underline" href={`/erp/accounts/${a.id}`}>{a.name}</Link>{a.segment && <span className="ml-1 rounded bg-cream px-1 text-[10px]">{a.segment}</span>}</td>
                    <td>{a.group.name}</td><td className="text-xs">{a.kind.toLowerCase()}</td><td>{a.city ?? ""}</td><td>{a.mobile ?? ""}</td><td className="font-mono text-xs">{a.gstin ?? ""}</td>
                    <td className="text-right tabular-nums">{b && b.amount ? drcr(b.amount) : "—"}</td>
                    <td className="text-right tabular-nums">{b && b.fine ? b.fine.toFixed(3) : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={pg.page} size={pg.size} total={count} params={sp} />
    </div>
  );
}
