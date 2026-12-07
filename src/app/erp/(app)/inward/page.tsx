import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { date } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, PageHeader, Section } from "@/components/ui";
import { createArrival } from "../ops-actions";
import { EntityPicker } from "@/components/erp/autofill";

export const metadata = { title: "HO inward" };

export default async function InwardList() {
  const user = await requireStaff("inward.manage");
  const [inwards, locations] = await Promise.all([
    db.inward.findMany({ include: { location: { select: { name: true } }, jobCard: { select: { jobNo: true } }, _count: { select: { items: true } } }, orderBy: { createdAt: "desc" }, take: 50 }),
    db.location.findMany({ where: { active: true }, select: { id: true, name: true, type: true } }),
  ]);
  const hq = locations.find((l) => l.type === "WAREHOUSE");
  return (
    <div className="space-y-6">
      <PageHeader title="HO inward" subtitle="Arrival → QC → hallmarking (HUID) → certification → tagging into stock." />
      <div className="card overflow-x-auto">
        <table className="tbl text-sm"><thead><tr><th>Inward</th><th>Date</th><th>Source</th><th>Job</th><th>Site</th><th className="text-right">Pcs</th><th>Stage</th></tr></thead>
          <tbody>{inwards.map((i) => <tr key={i.id}><td><Link href={`/erp/inward/${i.id}`} className="font-mono text-gold-700">{i.inwardNo}</Link></td><td>{date(i.createdAt)}</td><td>{i.source.replace("_", " ").toLowerCase()}</td><td>{i.jobCard?.jobNo ?? "—"}</td><td>{i.location.name}</td><td className="text-right">{i._count.items}</td><td><Badge value={i.stage} /></td></tr>)}</tbody>
        </table>
      </div>
      <Section title="Record an arrival (untagged goods)">
        <ActionForm action={createArrival} className="grid gap-3 sm:grid-cols-4">
          <select name="source" className="input"><option value="PURCHASE">Purchase (ready goods)</option><option value="CONSIGNMENT">Consignment in</option><option value="JOB_WORK">Job work</option></select>
          <EntityPicker name="supplierId" kind="supplier" fill={false} showNote={false} placeholder="Supplier / karigar" />
          <EntityPicker name="variantId" kind="variant" required showNote={false} placeholder="SKU or product name (fills weights)" className="sm:col-span-2" />
          <input name="pcs" type="number" min={1} defaultValue={1} placeholder="Pieces" className="input" />
          <input name="grossWeight" type="number" step="0.001" placeholder="Gross wt / pc" className="input" />
          <input name="netWeight" type="number" step="0.001" placeholder="Net wt / pc" className="input" />
          <input name="diamondCts" type="number" step="0.001" placeholder="Diamond ct / pc" className="input" />
          <input name="costPrice" type="number" step="0.01" placeholder="Cost / pc" className="input" />
          <select name="locationId" defaultValue={hq?.id ?? user.locationId ?? undefined} className="input">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
          <input name="notes" placeholder="Notes / challan" className="input" />
          <Submit>Record arrival</Submit>
        </ActionForm>
      </Section>
    </div>
  );
}
