import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { date, money } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, PageHeader, Section, Stat } from "@/components/ui";
import { Pager } from "@/components/erp/pager";
import { pageArgs } from "@/lib/paging";
import { createRepair } from "../sales-actions";
import { EntityPicker, LookupInput } from "@/components/erp/autofill";

export const metadata = { title: "Repairs" };

export default async function Repairs({ searchParams }: PageProps<"/erp/repairs">) {
  const user = await requireStaff("repairs.manage");
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const pg = pageArgs(sp);
  const rWhere = status ? { status: status as never } : { status: { not: "CANCELLED" as const } };
  const [repairs, count, statusCounts, locations] = await Promise.all([
    db.repair.findMany({ where: rWhere, include: { account: { select: { name: true } } }, orderBy: { createdAt: "desc" }, skip: pg.skip, take: pg.take }),
    db.repair.count({ where: rWhere }),
    db.repair.groupBy({ by: ["status"], _count: true }),
    db.location.findMany({ where: { active: true, type: { not: "WAREHOUSE" } }, select: { id: true, name: true } }),
  ]);
  const cnt = (s: string) => statusCounts.find((x) => x.status === s)?._count ?? 0;
  const overdue = repairs.filter((r) => r.promisedDate && r.promisedDate < new Date() && !["DELIVERED", "CANCELLED"].includes(r.status)).length;
  return (
    <div className="space-y-6">
      <PageHeader title="Repairs" subtitle="Intake with weight & photo → karigar → ready (weight out) → delivered & billed (SAC 9987, 18% GST)." />
      <div className="grid gap-4 sm:grid-cols-4"><Stat label="Received" value={cnt("RECEIVED")} /><Stat label="With karigar" value={cnt("SENT_TO_KARIGAR")} /><Stat label="Ready for pickup" value={cnt("READY")} /><Stat label="Overdue" value={overdue} /></div>
      <Section title="Repair intake">
        <ActionForm action={createRepair} className="grid gap-3 sm:grid-cols-4">
          <LookupInput name="ourTag" kind="tag" uppercase autoFocus map={{ description: "-" }} placeholder="Our tag no. (scan to fill item, weight, buyer)" className="sm:col-span-2" />
          <EntityPicker name="accountId" kind="customer" fill={false} placeholder="Existing customer: name or mobile" className="sm:col-span-2" />
          <input name="customerName" placeholder="or new customer name" className="input" />
          <input name="mobile" placeholder="Mobile" inputMode="numeric" className="input" />
          <input name="itemName" placeholder="Item (e.g. Gold chain)" className="input" required />
          <input name="description" placeholder="Work requested (solder, polish, resize…)" className="input sm:col-span-2" required />
          <select name="purity" className="input"><option value="">Purity</option>{["22K", "18K", "14K", "925", "950"].map((p) => <option key={p}>{p}</option>)}</select>
          <input name="grossWeightIn" type="number" step="0.001" placeholder="Gross wt in (g)" className="input" required />
          <input name="netWeightIn" type="number" step="0.001" placeholder="Net wt in (g)" className="input" />
          <input name="estimate" type="number" step="0.01" placeholder="Estimate ₹" className="input" />
          <input name="promisedDate" type="date" className="input" />
          <select name="locationId" data-remember="repair-store" defaultValue={user.locationId ?? undefined} className="input">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
          <input name="photo" type="file" accept="image/*" className="input sm:col-span-2" />
          <Submit>Create repair ticket</Submit>
        </ActionForm>
      </Section>
      <div className="flex flex-wrap gap-1.5">
        <Link href="/erp/repairs" className={`seg ${!status ? "seg-on" : ""}`}>Open</Link>
        {["RECEIVED", "SENT_TO_KARIGAR", "READY", "DELIVERED", "CANCELLED"].map((s) => <Link key={s} href={`?status=${s}`} className={`seg ${status === s ? "seg-on" : ""}`}>{s.replaceAll("_", " ").toLowerCase()}</Link>)}
      </div>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm"><thead><tr><th>Repair</th><th>Date</th><th>Customer</th><th>Item / work</th><th className="text-right">Wt in</th><th className="text-right">Wt out</th><th className="text-right">Estimate</th><th>Promised</th><th>Karigar</th><th>Status</th></tr></thead>
          <tbody>{repairs.map((r) => <tr key={r.id}><td><Link href={`/erp/repairs/${r.id}`} className="font-mono text-gold-700">{r.repairNo}</Link></td><td>{date(r.createdAt)}</td><td>{r.account.name}</td><td>{r.itemName}<span className="block text-xs text-muted">{r.description}</span></td><td className="text-right">{n(r.grossWeightIn).toFixed(3)}</td><td className="text-right">{r.grossWeightOut ? n(r.grossWeightOut).toFixed(3) : ""}</td><td className="text-right">{money(r.estimate)}</td><td className={r.promisedDate && r.promisedDate < new Date() && !["DELIVERED", "CANCELLED"].includes(r.status) ? "text-red-700" : ""}>{r.promisedDate ? date(r.promisedDate) : "—"}</td><td>{r.karigarName}</td><td><Badge value={r.status} /></td></tr>)}</tbody>
        </table>
      </div>
      <Pager page={pg.page} size={pg.size} total={count} params={sp} />
    </div>
  );
}
