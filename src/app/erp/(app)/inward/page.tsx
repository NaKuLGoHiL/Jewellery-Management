import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { date } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, PageHeader, Section } from "@/components/ui";
import { createArrival } from "../ops-actions";

export const metadata = { title: "HO inward" };

export default async function InwardList() {
  const user = await requireStaff("inward.manage");
  const [inwards, variants, suppliers, locations] = await Promise.all([
    db.inward.findMany({ include: { location: true, jobCard: true, _count: { select: { items: true } } }, orderBy: { createdAt: "desc" } }),
    db.productVariant.findMany({ where: { active: true }, include: { product: true }, orderBy: { sku: "asc" } }),
    db.account.findMany({ where: { kind: { in: ["SUPPLIER", "KARIGAR"] } }, orderBy: { name: "asc" } }),
    db.location.findMany({ where: { active: true } }),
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
          <select name="supplierId" className="input"><option value="">Supplier / karigar…</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <select name="variantId" className="input sm:col-span-2" required><option value="">SKU…</option>{variants.map((v) => <option key={v.id} value={v.id}>{v.sku} · {v.product.name} {v.size ?? ""}</option>)}</select>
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
