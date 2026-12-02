import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHeader, Section } from "@/components/ui";
import { setReorderLevel } from "../stock-actions";

export const metadata = { title: "Re-order level" };

/** Taging → Re Order Level: minimum pieces per category / purity / site, with shortfall. */
export default async function Reorder() {
  const user = await requireStaff("inventory.view");
  const [levels, categories, locations, raws] = await Promise.all([
    db.reorderLevel.findMany(),
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.location.findMany({ where: { active: true } }),
    db.rawMaterial.findMany({ include: { stock: true } }),
  ]);
  const counts = await db.inventoryItem.groupBy({ by: ["locationId", "variantId"], where: { status: "IN_STOCK" }, _count: true });
  const variants = await db.productVariant.findMany({ where: { id: { in: counts.map((c) => c.variantId) } }, include: { product: true } });
  const vmap = new Map(variants.map((v) => [v.id, v.product]));
  const have = (categoryId: string, locationId: string, purity: string) => counts.filter((c) => c.locationId === locationId && vmap.get(c.variantId)?.categoryId === categoryId && (purity === "ANY" || vmap.get(c.variantId)?.purity === purity)).reduce((s, c) => s + c._count, 0);
  const cat = new Map(categories.map((c) => [c.id, c.name]));
  const loc = new Map(locations.map((l) => [l.id, l.name]));
  const rows = levels.map((l) => ({ ...l, have: have(l.categoryId, l.locationId, l.purity) })).sort((a, b) => a.have - a.minPieces - (b.have - b.minPieces));
  const rawLow = raws.filter((r) => r.stock.reduce((s, x) => s + Number(x.quantity), 0) < Number(r.reorderLevel));
  return (
    <div className="space-y-6">
      <PageHeader title="Re-order level" subtitle="Finished-goods minimums per store and raw-material re-order points." />
      <div className="card overflow-x-auto">
        <table className="tbl text-sm"><thead><tr><th>Site</th><th>Category</th><th>Purity</th><th className="text-right">Minimum</th><th className="text-right">In stock</th><th className="text-right">Shortfall</th><th /></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td>{loc.get(r.locationId)}</td><td>{cat.get(r.categoryId)}</td><td>{r.purity}</td><td className="text-right">{r.minPieces}</td><td className="text-right">{r.have}</td><td className={`text-right font-semibold ${r.have < r.minPieces ? "text-red-700" : "text-emerald-700"}`}>{Math.max(0, r.minPieces - r.have) || "OK"}</td><td>{r.have < r.minPieces && <Link href="/erp/job-cards/new" className="btn-outline btn-sm">Plan production</Link>}</td></tr>)}</tbody>
        </table>
      </div>
      {user.permissions.has("inventory.adjust") && (
        <Section title="Set a level">
          <ActionForm action={setReorderLevel} className="grid gap-3 sm:grid-cols-5">
            <select name="locationId" className="input">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
            <select name="categoryId" className="input">{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <select name="purity" className="input"><option value="ANY">Any purity</option>{["22K", "18K", "14K", "925", "950"].map((p) => <option key={p}>{p}</option>)}</select>
            <input name="minPieces" type="number" min={0} placeholder="Min pieces" className="input" />
            <Submit>Save</Submit>
          </ActionForm>
        </Section>
      )}
      <Section title="Raw material below re-order level">
        {rawLow.length ? <ul className="text-sm">{rawLow.map((r) => <li key={r.id}><Link href={`/erp/raw-materials/${r.id}`} className="text-gold-700 underline">{r.name}</Link>: {r.stock.reduce((s, x) => s + Number(x.quantity), 0).toFixed(3)} / {Number(r.reorderLevel)} {r.unit}</li>)}</ul> : <p className="text-sm text-muted">All raw materials above re-order level.</p>}
        <Link href="/erp/purchase-requests" className="btn-outline btn-sm mt-3">Raise purchase request</Link>
      </Section>
    </div>
  );
}
