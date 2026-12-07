import "server-only";
import { db } from "@/lib/db";

export type Shortfall = { key: string; label: string; where: string; short: string; href: string };
export type RawShortfall = { id: string; name: string; unit: string; short: number };

/** Raw materials below their re-order level, with the quantity needed to get back to it. */
export async function rawShortfalls(): Promise<RawShortfall[]> {
  const raws = await db.rawMaterial.findMany({ where: { active: true, reorderLevel: { gt: 0 } }, select: { id: true, name: true, unit: true, reorderLevel: true, stock: { select: { quantity: true } } }, orderBy: { name: "asc" } });
  return raws
    .map((r) => ({ id: r.id, name: r.name, unit: r.unit, short: +(Number(r.reorderLevel) - r.stock.reduce((s, x) => s + Number(x.quantity), 0)).toFixed(3) }))
    .filter((r) => r.short > 0);
}

/** Finished-goods re-order levels and raw materials that are below their minimums. */
export async function reorderShortfalls(): Promise<Shortfall[]> {
  const [levels, raws] = await Promise.all([db.reorderLevel.findMany(), rawShortfalls()]);
  const out: Shortfall[] = [];

  if (levels.length) {
    const [counts, categories, locations] = await Promise.all([
      db.inventoryItem.groupBy({ by: ["locationId", "variantId"], where: { status: "IN_STOCK" }, _count: true }),
      db.category.findMany({ where: { id: { in: [...new Set(levels.map((l) => l.categoryId))] } }, select: { id: true, name: true } }),
      db.location.findMany({ where: { id: { in: [...new Set(levels.map((l) => l.locationId))] } }, select: { id: true, name: true } }),
    ]);
    const variants = await db.productVariant.findMany({
      where: { id: { in: [...new Set(counts.map((c) => c.variantId))] } },
      select: { id: true, product: { select: { categoryId: true, purity: true } } },
    });
    const vmap = new Map(variants.map((v) => [v.id, v.product]));
    const cat = new Map(categories.map((c) => [c.id, c.name]));
    const loc = new Map(locations.map((l) => [l.id, l.name]));
    for (const l of levels) {
      const have = counts
        .filter((c) => c.locationId === l.locationId && vmap.get(c.variantId)?.categoryId === l.categoryId && (l.purity === "ANY" || vmap.get(c.variantId)?.purity === l.purity))
        .reduce((s, c) => s + c._count, 0);
      if (have < l.minPieces) {
        out.push({
          key: l.id,
          label: `${cat.get(l.categoryId) ?? "Category"}${l.purity !== "ANY" ? ` ${l.purity}` : ""}`,
          where: loc.get(l.locationId) ?? "—",
          short: `${l.minPieces - have} pcs`,
          href: "/erp/reorder",
        });
      }
    }
  }

  for (const r of raws) {
    out.push({ key: r.id, label: r.name, where: "Raw material", short: `${String(r.short)} ${r.unit}`, href: "/erp/purchase-requests?reorder=1" });
  }
  return out;
}
