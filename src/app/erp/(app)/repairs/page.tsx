import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { date, money } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, PageHeader, Section, Stat } from "@/components/ui";
import { createRepair } from "../sales-actions";

export const metadata = { title: "Repairs" };

export default async function Repairs({ searchParams }: PageProps<"/erp/repairs">) {
  const user = await requireStaff("repairs.manage");
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const [repairs, customers, locations] = await Promise.all([
    db.repair.findMany({ where: status ? { status: status as never } : { status: { not: "CANCELLED" } }, include: { account: true, location: true }, orderBy: { createdAt: "desc" } }),
    db.account.findMany({ where: { kind: "CUSTOMER", active: true }, orderBy: { name: "asc" } }),
    db.location.findMany({ where: { active: true, type: { not: "WAREHOUSE" } } }),
  ]);
  const cnt = (s: string) => repairs.filter((r) => r.status === s).length;
  const overdue = repairs.filter((r) => r.promisedDate && r.promisedDate < new Date() && !["DELIVERED", "CANCELLED"].includes(r.status)).length;
  return (
    <div className="space-y-6">
      <PageHeader title="Repairs" subtitle="Intake with weight & photo → karigar → ready (weight out) → delivered & billed (SAC 9987, 18% GST)." />
      <div className="grid gap-4 sm:grid-cols-4"><Stat label="Received" value={cnt("RECEIVED")} /><Stat label="With karigar" value={cnt("SENT_TO_KARIGAR")} /><Stat label="Ready for pickup" value={cnt("READY")} /><Stat label="Overdue" value={overdue} /></div>
      <div className="flex flex-wrap gap-1.5">
        <Link href="/erp/repairs" className={`btn-sm rounded-full ${!status ? "btn-primary" : "btn-outline"}`}>Open</Link>
        {["RECEIVED", "SENT_TO_KARIGAR", "READY", "DELIVERED", "CANCELLED"].map((s) => <Link key={s} href={`?status=${s}`} className={`btn-sm rounded-full ${status === s ? "btn-primary" : "btn-outline"}`}>{s.replaceAll("_", " ").toLowerCase()}</Link>)}
      </div>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm"><thead><tr><th>Repair</th><th>Date</th><th>Customer</th><th>Item / work</th><th className="text-right">Wt in</th><th className="text-right">Wt out</th><th className="text-right">Estimate</th><th>Promised</th><th>Karigar</th><th>Status</th></tr></thead>
          <tbody>{repairs.map((r) => <tr key={r.id}><td><Link href={`/erp/repairs/${r.id}`} className="font-mono text-gold-700">{r.repairNo}</Link></td><td>{date(r.createdAt)}</td><td>{r.account.name}</td><td>{r.itemName}<span className="block text-xs text-muted">{r.description}</span></td><td className="text-right">{n(r.grossWeightIn).toFixed(3)}</td><td className="text-right">{r.grossWeightOut ? n(r.grossWeightOut).toFixed(3) : ""}</td><td className="text-right">{money(r.estimate)}</td><td className={r.promisedDate && r.promisedDate < new Date() && !["DELIVERED", "CANCELLED"].includes(r.status) ? "text-red-700" : ""}>{r.promisedDate ? date(r.promisedDate) : "—"}</td><td>{r.karigarName}</td><td><Badge value={r.status} /></td></tr>)}</tbody>
        </table>
      </div>
      <Section title="Repair intake">
        <ActionForm action={createRepair} className="grid gap-3 sm:grid-cols-4">
          <select name="accountId" className="input sm:col-span-2"><option value="">Existing customer… (or fill name + mobile)</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.mobile ? ` · ${c.mobile}` : ""}</option>)}</select>
          <input name="customerName" placeholder="New customer name" className="input" />
          <input name="mobile" placeholder="Mobile" className="input" />
          <input name="itemName" placeholder="Item (e.g. Gold chain)" className="input" required />
          <input name="description" placeholder="Work requested (solder, polish, resize…)" className="input sm:col-span-2" required />
          <select name="purity" className="input"><option value="">Purity</option>{["22K", "18K", "14K", "925", "950"].map((p) => <option key={p}>{p}</option>)}</select>
          <input name="grossWeightIn" type="number" step="0.001" placeholder="Gross wt in (g)" className="input" required />
          <input name="netWeightIn" type="number" step="0.001" placeholder="Net wt in (g)" className="input" />
          <input name="ourTag" placeholder="Our tag no. (if ours)" className="input" />
          <input name="estimate" type="number" step="0.01" placeholder="Estimate ₹" className="input" />
          <input name="promisedDate" type="date" className="input" />
          <select name="locationId" defaultValue={user.locationId ?? undefined} className="input">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
          <input name="photo" type="file" accept="image/*" className="input sm:col-span-2" />
          <Submit>Create repair ticket</Submit>
        </ActionForm>
      </Section>
    </div>
  );
}
