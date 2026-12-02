import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { dateTime, money } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { KV, PageHeader, Section } from "@/components/ui";
import { adjustRawStock } from "../../ops-actions";

export default async function RawMaterialPage({ params }: PageProps<"/erp/raw-materials/[id]">) {
  const user = await requireStaff("inventory.view");
  const { id } = await params;
  const [r, locations] = await Promise.all([
    db.rawMaterial.findUnique({ where: { id }, include: { stock: { include: { location: true } }, movements: { orderBy: { createdAt: "desc" }, take: 200 } } }),
    db.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  if (!r) notFound();
  const loc = new Map(locations.map((l) => [l.id, l.name]));
  return (
    <div className="space-y-6">
      <PageHeader title={r.name} subtitle={`${r.code} · ${r.type.toLowerCase()} · unit ${r.unit}`} back={{ href: "/erp/raw-materials", label: "Raw material" }} />
      <Section title="Details">
        <KV items={[["Purity", r.purity], ["Shape", r.shape], ["Size", r.sizeRange], ["Quality", r.quality], ["Re-order level", `${n(r.reorderLevel)} ${r.unit}`], ["Average rate", money(r.rate)], ...r.stock.map((s): [string, string] => [`Stock · ${s.location.name}`, `${n(s.quantity).toFixed(3)} ${r.unit}`])]} />
      </Section>
      {user.permissions.has("rawmaterial.manage") && (
        <Section title="Stock adjustment / consumption">
          <ActionForm action={adjustRawStock} className="grid gap-3 sm:grid-cols-6">
            <input type="hidden" name="rawMaterialId" value={r.id} />
            <select name="locationId" className="input">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
            <select name="dir" className="input"><option value="IN">Add (IN)</option><option value="OUT">Remove (OUT)</option></select>
            <select name="type" className="input"><option>ADJUSTMENT</option><option>CONSUMPTION</option><option>OPENING</option><option>REFINING_LOSS</option></select>
            <input name="qty" type="number" step="0.001" placeholder={`Qty (${r.unit})`} className="input" required />
            <input name="rate" type="number" step="0.01" placeholder="Rate (IN only)" className="input" />
            <input name="note" placeholder="Note" className="input" />
            <Submit>Post</Submit>
          </ActionForm>
        </Section>
      )}
      <Section title="Movements">
        <table className="tbl text-sm">
          <thead><tr><th>When</th><th>Site</th><th>Type</th><th className="text-right">Qty</th><th className="text-right">Rate</th><th>Reference</th><th>Note</th></tr></thead>
          <tbody>{r.movements.map((m) => <tr key={m.id}><td>{dateTime(m.createdAt)}</td><td>{loc.get(m.locationId)}</td><td className="text-xs">{m.type}</td><td className={`text-right tabular-nums ${n(m.quantity) < 0 ? "text-red-700" : "text-emerald-700"}`}>{n(m.quantity) > 0 ? "+" : ""}{n(m.quantity).toFixed(3)}</td><td className="text-right">{m.rate ? money(m.rate) : ""}</td><td className="font-mono text-xs">{m.reference}</td><td className="text-muted">{m.note}</td></tr>)}</tbody>
        </table>
      </Section>
    </div>
  );
}
