import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { money } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHeader, Section } from "@/components/ui";
import { createRawMaterial } from "../ops-actions";

export const metadata = { title: "Raw material" };
const TYPES = ["METAL", "DIAMOND", "GEMSTONE", "FINDING", "PACKAGING", "CONSUMABLE"];

export default async function RawMaterials({ searchParams }: PageProps<"/erp/raw-materials">) {
  const user = await requireStaff("inventory.view");
  const sp = await searchParams;
  const type = typeof sp.type === "string" && TYPES.includes(sp.type) ? sp.type : undefined;
  const [raws, locations] = await Promise.all([
    db.rawMaterial.findMany({ where: type ? { type: type as never } : {}, include: { stock: true }, orderBy: [{ type: "asc" }, { code: "asc" }] }),
    db.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  const value = raws.reduce((s, r) => s + r.stock.reduce((a, x) => a + n(x.quantity), 0) * n(r.rate), 0);
  return (
    <div className="space-y-6">
      <PageHeader title="Raw material" subtitle={`Gold, silver, platinum, diamonds, gemstones, findings and packaging · stock value ${money(value)}`}
        actions={<><Link href="/erp/purchase-requests" className="btn-outline">Purchase requests</Link><Link href="/erp/purchase-orders" className="btn-primary">Purchase orders</Link></>} />
      <div className="flex flex-wrap gap-1.5">
        <Link href="/erp/raw-materials" className={`btn-sm rounded-full ${!type ? "btn-primary" : "btn-outline"}`}>All</Link>
        {TYPES.map((t) => <Link key={t} href={`?type=${t}`} className={`btn-sm rounded-full ${type === t ? "btn-primary" : "btn-outline"}`}>{t.toLowerCase()}</Link>)}
      </div>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm">
          <thead><tr><th>Code</th><th>Material</th><th>Type</th><th>Spec</th>{locations.map((l) => <th key={l.id} className="text-right">{l.code}</th>)}<th className="text-right">Total</th><th className="text-right">Avg rate</th><th className="text-right">Value</th><th /></tr></thead>
          <tbody>
            {raws.map((r) => {
              const total = r.stock.reduce((s, x) => s + n(x.quantity), 0);
              const low = total < n(r.reorderLevel);
              return (
                <tr key={r.id}>
                  <td><Link href={`/erp/raw-materials/${r.id}`} className="font-mono text-gold-700">{r.code}</Link></td>
                  <td className="font-medium">{r.name}</td><td className="text-xs">{r.type.toLowerCase()}</td>
                  <td className="text-xs text-muted">{[r.purity, r.shape, r.sizeRange, r.quality].filter(Boolean).join(" · ")}</td>
                  {locations.map((l) => <td key={l.id} className="text-right tabular-nums">{n(r.stock.find((s) => s.locationId === l.id)?.quantity) || ""}</td>)}
                  <td className="text-right font-medium tabular-nums">{total.toFixed(3)} {r.unit}</td>
                  <td className="text-right">{money(r.rate)}</td>
                  <td className="text-right">{money(total * n(r.rate))}</td>
                  <td>{low && <span className="rounded bg-red-50 px-1.5 text-[11px] text-red-700">Reorder</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {user.permissions.has("rawmaterial.manage") && (
        <Section title="Add raw material">
          <ActionForm action={createRawMaterial} className="grid gap-3 sm:grid-cols-4">
            <input name="code" placeholder="Code (e.g. AU995)" className="input" required />
            <input name="name" placeholder="Name" className="input" required />
            <select name="type" className="input">{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
            <select name="metalType" className="input"><option value="">Metal (if metal)</option><option>GOLD</option><option>SILVER</option><option>PLATINUM</option></select>
            <input name="purity" placeholder="Purity (24K, 22K, 925)" className="input" />
            <select name="unit" className="input"><option value="">Unit (auto)</option><option>g</option><option>ct</option><option>pcs</option></select>
            <input name="shape" placeholder="Shape (diamonds)" className="input" />
            <input name="sizeRange" placeholder="Size / sieve" className="input" />
            <input name="quality" placeholder="Quality (EF-VVS)" className="input" />
            <input name="reorderLevel" type="number" step="0.001" placeholder="Re-order level" className="input" />
            <input name="rate" type="number" step="0.01" placeholder="Rate per unit" className="input" />
            <Submit>Add</Submit>
          </ActionForm>
        </Section>
      )}
    </div>
  );
}
