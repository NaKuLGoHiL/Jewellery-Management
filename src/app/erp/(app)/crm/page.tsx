import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { balances, drcr, n } from "@/lib/erp";
import { ageDays, date, fromNow, money } from "@/lib/format";
import { PageHeader, Stat } from "@/components/ui";

export const metadata = { title: "CRM" };

/** M16: customer 360 — lifetime value, last visit, balance, loyalty, events. */
export default async function CRM({ searchParams }: PageProps<"/erp/crm">) {
  await requireStaff("crm.manage");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const seg = typeof sp.segment === "string" ? sp.segment : undefined;
  const customers = await db.account.findMany({
    where: { kind: "CUSTOMER", segment: seg as never, ...(q && { OR: [{ name: { contains: q, mode: "insensitive" } }, { mobile: { contains: q } }, { email: { contains: q, mode: "insensitive" } }] }) },
    include: { vouchers: { where: { type: "SALE", status: "POSTED" }, select: { total: true, date: true } }, _count: { select: { repairs: true, salesOrders: true } } },
    orderBy: { name: "asc" },
    take: 300,
  });
  const bal = await balances(customers.map((c) => c.id));
  const rows = customers.map((c) => ({ ...c, ltv: c.vouchers.reduce((s, v) => s + n(v.total), 0), visits: c.vouchers.length, last: c.vouchers.reduce<Date | null>((m, v) => (!m || v.date > m ? v.date : m), null), bal: bal.get(c.id)?.amount ?? n(c.openingBalance) })).sort((a, b) => b.ltv - a.ltv);
  const today = new Date();
  const soon = (d: Date | null) => {
    if (!d) return null;
    const x = new Date(today.getFullYear(), d.getMonth(), d.getDate());
    if (x < new Date(today.getFullYear(), today.getMonth(), today.getDate())) x.setFullYear(x.getFullYear() + 1);
    const days = Math.round((x.getTime() - today.setHours(0, 0, 0, 0)) / 86400000);
    return days <= 30 ? days : null;
  };
  const events = customers.flatMap((c) => [{ c, kind: "Birthday", d: soon(c.dob) }, { c, kind: "Anniversary", d: soon(c.anniversary) }]).filter((e) => e.d !== null).sort((a, b) => a.d! - b.d!);
  const [leads, due] = await Promise.all([db.lead.count({ where: { status: { in: ["NEW", "CONTACTED", "QUALIFIED"] } } }), db.reminder.count({ where: { done: false, dueAt: { lte: fromNow(1) } } })]);
  return (
    <div className="space-y-6">
      <PageHeader title="CRM & marketing" subtitle="Customer 360, birthdays & anniversaries, leads pipeline, follow-ups and campaigns."
        actions={<><Link href="/erp/crm/leads" className="btn-outline">Leads</Link><Link href="/erp/crm/tasks" className="btn-outline">To-do / reminders</Link><Link href="/erp/crm/campaigns" className="btn-outline">Campaigns</Link><Link href="/erp/accounts/new?kind=CUSTOMER" className="btn-primary">New customer</Link></>} />
      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Customers" value={customers.length} /><Stat label="Lifetime sales" value={money(rows.reduce((s, r) => s + r.ltv, 0))} /><Stat label="Open leads" value={leads} /><Stat label="Follow-ups due" value={due} />
      </div>
      {events.length > 0 && (
        <div className="card p-4">
          <h2 className="mb-2 font-semibold">Next 30 days</h2>
          <ul className="grid gap-1 text-sm sm:grid-cols-2">{events.slice(0, 12).map((e, i) => <li key={i}><span className={`mr-2 rounded px-1.5 text-[11px] ${e.kind === "Birthday" ? "bg-pink-50 text-pink-700" : "bg-violet-50 text-violet-700"}`}>{e.kind}</span><Link className="text-gold-700 hover:underline" href={`/erp/accounts/${e.c.id}`}>{e.c.printName ?? e.c.name}</Link> · {e.d === 0 ? "today" : `in ${e.d} days`}{e.c.mobile ? ` · ${e.c.mobile}` : ""}</li>)}</ul>
        </div>
      )}
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Name, mobile, email" className="input w-64" />
        <select name="segment" defaultValue={seg ?? ""} className="input w-40"><option value="">All segments</option><option>RETAIL</option><option>HNI</option><option>CORPORATE</option><option>DEALER</option></select>
        <button className="btn-primary">Filter</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm"><thead><tr><th>Customer</th><th>Segment</th><th>Mobile</th><th className="text-right">Lifetime value</th><th className="text-right">Bills</th><th>Last purchase</th><th className="text-right">Balance</th><th className="text-right">Loyalty pts</th><th className="text-right">Orders / repairs</th><th>Birthday</th><th>Anniversary</th></tr></thead>
          <tbody>{rows.map((c) => <tr key={c.id}><td><Link href={`/erp/accounts/${c.id}`} className="text-gold-700 hover:underline">{c.name}</Link></td><td className="text-xs">{c.segment}</td><td>{c.mobile}</td><td className="text-right">{money(c.ltv)}</td><td className="text-right">{c.visits}</td><td className={c.last && ageDays(c.last) > 180 ? "text-red-700" : ""}>{c.last ? date(c.last) : "—"}</td><td className="text-right">{c.bal ? drcr(c.bal) : ""}</td><td className="text-right">{c.loyaltyPoints}</td><td className="text-right">{c._count.salesOrders} / {c._count.repairs}</td><td>{c.dob ? date(c.dob) : ""}</td><td>{c.anniversary ? date(c.anniversary) : ""}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
