import Link from "next/link";
import type { MetalType } from "@prisma/client";
import { db } from "@/lib/db";
import { catalog, type CatalogFilters } from "@/lib/catalog";
import { ProductCard } from "@/components/product-card";

export const metadata = { title: "Shop" };

const s = (v: unknown) => (typeof v === "string" ? v : "");

export default async function ShopPage(props: PageProps<"/shop">) {
  const sp = await props.searchParams;
  const f: CatalogFilters = {
    q: s(sp.q) || undefined,
    category: s(sp.category) || undefined,
    collection: s(sp.collection) || undefined,
    metal: ["GOLD", "SILVER", "PLATINUM"].includes(s(sp.metal)) ? (s(sp.metal) as MetalType) : undefined,
    purity: s(sp.purity) || undefined,
    stone: s(sp.stone) === "DIAMOND" || s(sp.stone) === "GEMSTONE" ? (s(sp.stone) as "DIAMOND" | "GEMSTONE") : undefined,
    min: Number(s(sp.min)) || undefined,
    max: Number(s(sp.max)) || undefined,
    inStock: s(sp.inStock) === "1",
    sort: (["new", "price_asc", "price_desc"].includes(s(sp.sort)) ? s(sp.sort) : "new") as CatalogFilters["sort"],
  };
  const [products, categories, collections, purities] = await Promise.all([
    catalog(f),
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.collection.findMany({ orderBy: { name: "asc" } }),
    db.product.findMany({ where: { status: "ACTIVE", onlineVisible: true }, distinct: ["purity"], select: { purity: true } }),
  ]);
  const title = categories.find((c) => c.slug === f.category)?.name ?? collections.find((c) => c.slug === f.collection)?.name ?? (f.q ? `“${f.q}”` : "All jewellery");

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6">
        <p className="text-xs text-muted"><Link href="/">Home</Link> / Shop</p>
        <h1 className="font-serif text-4xl font-semibold">{title}</h1>
        <p className="text-sm text-muted">{products.length} designs</p>
      </div>

      <div className="grid gap-8 md:grid-cols-[220px_1fr]">
        <div>
        {/* Filters collapse behind a toggle on small screens (no JS needed) */}
        <input id="filters-toggle" type="checkbox" className="peer hidden" />
        <label htmlFor="filters-toggle" className="btn-outline w-full cursor-pointer md:hidden">
          Filters & sort
        </label>
        <form className="mt-4 hidden space-y-5 text-sm peer-checked:block md:mt-0 md:block">
          {f.q && <input type="hidden" name="q" value={f.q} />}
          <div>
            <p className="field-label">Category</p>
            <select name="category" defaultValue={f.category ?? ""} className="input">
              <option value="">All</option>
              {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <p className="field-label">Collection</p>
            <select name="collection" defaultValue={f.collection ?? ""} className="input">
              <option value="">All</option>
              {collections.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <p className="field-label">Metal</p>
            <select name="metal" defaultValue={f.metal ?? ""} className="input">
              <option value="">Any</option>
              <option value="GOLD">Gold</option>
              <option value="SILVER">Silver</option>
              <option value="PLATINUM">Platinum</option>
            </select>
          </div>
          <div>
            <p className="field-label">Purity</p>
            <select name="purity" defaultValue={f.purity ?? ""} className="input">
              <option value="">Any</option>
              {purities.map((p) => <option key={p.purity} value={p.purity}>{p.purity}</option>)}
            </select>
          </div>
          <div>
            <p className="field-label">Stone</p>
            <select name="stone" defaultValue={f.stone ?? ""} className="input">
              <option value="">Any</option>
              <option value="DIAMOND">Diamond</option>
              <option value="GEMSTONE">Gemstone</option>
            </select>
          </div>
          <div>
            <p className="field-label">Price (₹)</p>
            <div className="flex gap-2">
              <input name="min" type="number" placeholder="Min" defaultValue={f.min} className="input" />
              <input name="max" type="number" placeholder="Max" defaultValue={f.max} className="input" />
            </div>
          </div>
          <div>
            <p className="field-label">Sort</p>
            <select name="sort" defaultValue={f.sort} className="input">
              <option value="new">Newest</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="inStock" value="1" defaultChecked={f.inStock} /> In stock only
          </label>
          <div className="flex gap-2">
            <button className="btn-primary flex-1">Apply</button>
            <Link href="/shop" className="btn-outline">Clear</Link>
          </div>
        </form>
        </div>

        <div>
          {products.length === 0 ? (
            <div className="card p-10 text-center text-muted">No jewellery matches these filters.</div>
          ) : (
            <div className="grid grid-cols-2 gap-6 lg:grid-cols-3">
              {products.map((p, i) => <ProductCard key={p.slug} p={p} index={i} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
