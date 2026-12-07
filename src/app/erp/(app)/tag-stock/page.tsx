import Link from "next/link";
import type { ItemStatus, Prisma } from "@prisma/client";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { TOUCH, n } from "@/lib/erp";
import { money } from "@/lib/format";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Tag stock" };

const STOCK_TYPES: Record<string, { label: string; where: Prisma.InventoryItemWhereInput }> = {
  own: { label: "Own stock", where: { owned: true, status: { in: ["IN_STOCK", "RESERVED"] } } },
  consignment: { label: "Consignment (supplier-owned)", where: { owned: false, status: { in: ["IN_STOCK", "RESERVED"] } } },
  approval: { label: "Out on approval", where: { status: "ON_APPROVAL" } },
  transit: { label: "In transit", where: { status: "IN_TRANSIT" } },
  all: { label: "All available", where: { status: { in: ["IN_STOCK", "RESERVED", "ON_APPROVAL", "IN_TRANSIT"] as ItemStatus[] } } },
};

/** Taging → Tag Stock: Jwelly-style summary by item with filters and weight/value totals. */
export default async function TagStock({ searchParams }: PageProps<"/erp/tag-stock">) {
  await requireStaff("inventory.view");
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === "string" && sp[k] ? (sp[k] as string) : undefined);
  const stockType = STOCK_TYPES[s("type") ?? "all"] ? (s("type") ?? "all") : "all";
  const groupBy = s("by") ?? "item";
  const where: Prisma.InventoryItemWhereInput = {
    ...STOCK_TYPES[stockType].where,
    locationId: s("site"),
    supplierId: s("supplier"),
    diamondQuality: s("quality") ? { contains: s("quality"), mode: "insensitive" } : undefined,
    variant: { productId: s("product"), product: { categoryId: s("category"), collectionId: s("group"), purity: s("purity"), metalType: s("metal") as never } },
  };
  const [items, categories, collections, locations, suppliers] = await Promise.all([
    db.inventoryItem.findMany({
      where,
      select: {
        grossWeight: true, netWeight: true, diamondCts: true, stoneCts: true, costPrice: true, mrp: true,
        location: { select: { name: true } },
        supplier: { select: { name: true } },
        variant: { select: { stones: { select: { type: true, caratWeight: true, ratePerCarat: true } }, product: { select: { code: true, name: true, purity: true, metalType: true, category: { select: { name: true } } } } } },
      },
    }),
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.collection.findMany({ orderBy: { name: "asc" } }),
    db.location.findMany({ where: { active: true } }),
    db.account.findMany({ where: { kind: { in: ["SUPPLIER", "KARIGAR"] } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  type Row = { key: string; label: string; tags: number; gross: number; dia: number; stn: number; net: number; fine: number; diaAmt: number; stnAmt: number; cost: number; mrp: number };
  const rows = new Map<string, Row>();
  for (const i of items) {
    const p = i.variant.product;
    const key = groupBy === "category" ? p.category.name : groupBy === "site" ? i.location.name : groupBy === "purity" ? `${p.metalType} ${p.purity}` : groupBy === "supplier" ? (i.supplier?.name ?? "In-house") : `${p.code} · ${p.name}`;
    const r = rows.get(key) ?? { key, label: key, tags: 0, gross: 0, dia: 0, stn: 0, net: 0, fine: 0, diaAmt: 0, stnAmt: 0, cost: 0, mrp: 0 };
    const dia = i.variant.stones.filter((x) => x.type === "DIAMOND");
    const gem = i.variant.stones.filter((x) => x.type !== "DIAMOND");
    r.tags++;
    r.gross += n(i.grossWeight);
    r.net += n(i.netWeight);
    r.fine += (n(i.netWeight) * (TOUCH[p.purity] ?? 0)) / 100;
    r.dia += n(i.diamondCts) || dia.reduce((a, x) => a + n(x.caratWeight), 0);
    r.stn += n(i.stoneCts) || gem.reduce((a, x) => a + n(x.caratWeight), 0);
    r.diaAmt += dia.reduce((a, x) => a + n(x.caratWeight) * n(x.ratePerCarat), 0);
    r.stnAmt += gem.reduce((a, x) => a + n(x.caratWeight) * n(x.ratePerCarat), 0);
    r.cost += n(i.costPrice);
    r.mrp += n(i.mrp);
    rows.set(key, r);
  }
  const list = [...rows.values()].sort((a, b) => a.label.localeCompare(b.label));
  const T = list.reduce((t, r) => ({ ...t, tags: t.tags + r.tags, gross: t.gross + r.gross, dia: t.dia + r.dia, stn: t.stn + r.stn, net: t.net + r.net, fine: t.fine + r.fine, diaAmt: t.diaAmt + r.diaAmt, stnAmt: t.stnAmt + r.stnAmt, cost: t.cost + r.cost, mrp: t.mrp + r.mrp }), { key: "", label: "Total", tags: 0, gross: 0, dia: 0, stn: 0, net: 0, fine: 0, diaAmt: 0, stnAmt: 0, cost: 0, mrp: 0 });
  const sel = (name: string, label: string, opts: [string, string][]) => (
    <label className="text-xs"><span className="field-label">{label}</span><select name={name} defaultValue={s(name) ?? ""} className="input h-9"><option value="">All</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
  );
  const w = (v: number) => v.toFixed(3);
  return (
    <div className="space-y-5">
      <PageHeader title="Tag stock" subtitle="Summary of tagged stock with Jwelly-style filters. Click an item to list its tags."
        actions={<><Link href="/erp/tag-query" className="btn-outline">Tag query</Link><Link href="/erp/stock-audit" className="btn-outline">Physical stock</Link><Link href={`/erp/print/labels?${new URLSearchParams(Object.entries(sp).filter(([, v]) => typeof v === "string") as [string, string][]).toString()}`} className="btn-outline">Print labels</Link></>} />
      <form className="card grid gap-3 p-4 sm:grid-cols-5">
        {sel("category", "Item type", categories.map((c) => [c.id, c.name]))}
        {sel("group", "Item group", collections.map((c) => [c.id, c.name]))}
        {sel("metal", "Metal", [["GOLD", "Gold"], ["SILVER", "Silver"], ["PLATINUM", "Platinum"]])}
        {sel("purity", "Purity", ["24K", "22K", "18K", "14K", "925", "950"].map((p) => [p, p]))}
        {sel("supplier", "Supplier", suppliers.map((x) => [x.id, x.name]))}
        {sel("site", "Site", locations.map((l) => [l.id, l.name]))}
        <label className="text-xs"><span className="field-label">Quality</span><input name="quality" defaultValue={s("quality")} placeholder="VVS, EF…" className="input h-9" /></label>
        <label className="text-xs"><span className="field-label">Stock type</span><select name="type" defaultValue={stockType} className="input h-9">{Object.entries(STOCK_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
        <label className="text-xs"><span className="field-label">Summary by</span><select name="by" defaultValue={groupBy} className="input h-9"><option value="item">Item</option><option value="category">Item type</option><option value="purity">Purity</option><option value="site">Site</option><option value="supplier">Supplier</option></select></label>
        <div className="flex items-end gap-2"><button className="btn-primary h-9">Show</button><Link href="/erp/tag-stock" className="btn-outline h-9">Reset</Link></div>
      </form>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm">
          <thead><tr><th>{groupBy === "item" ? "Item" : "Group"}</th><th className="text-right">Tags</th><th className="text-right">Pcs</th><th className="text-right">Gross wt</th><th className="text-right">Dia wt</th><th className="text-right">Stn wt</th><th className="text-right">Gold wt</th><th className="text-right">Fine</th><th className="text-right">Dia amt</th><th className="text-right">Stn amt</th><th className="text-right">Costing</th><th className="text-right">MRP</th></tr></thead>
          <tbody>{list.map((r) => <tr key={r.key}><td>{groupBy === "item" ? <Link className="text-gold-700 hover:underline" href={`/erp/inventory?q=${encodeURIComponent(r.label.split(" · ")[0])}&status=all`}>{r.label}</Link> : r.label}</td><td className="text-right">{r.tags}</td><td className="text-right">{r.tags}</td><td className="text-right tabular-nums">{w(r.gross)}</td><td className="text-right tabular-nums">{w(r.dia)}</td><td className="text-right tabular-nums">{w(r.stn)}</td><td className="text-right tabular-nums">{w(r.net)}</td><td className="text-right tabular-nums">{w(r.fine)}</td><td className="text-right">{money(r.diaAmt)}</td><td className="text-right">{money(r.stnAmt)}</td><td className="text-right">{money(r.cost)}</td><td className="text-right">{r.mrp ? money(r.mrp) : ""}</td></tr>)}</tbody>
          <tfoot><tr className="font-semibold"><td>Total</td><td className="text-right">{T.tags}</td><td className="text-right">{T.tags}</td><td className="text-right">{w(T.gross)}</td><td className="text-right">{w(T.dia)}</td><td className="text-right">{w(T.stn)}</td><td className="text-right">{w(T.net)}</td><td className="text-right">{w(T.fine)}</td><td className="text-right">{money(T.diaAmt)}</td><td className="text-right">{money(T.stnAmt)}</td><td className="text-right">{money(T.cost)}</td><td className="text-right">{T.mrp ? money(T.mrp) : ""}</td></tr></tfoot>
        </table>
      </div>
    </div>
  );
}
