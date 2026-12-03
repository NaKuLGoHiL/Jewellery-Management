import Link from "next/link";
import { SlidersHorizontal, X } from "lucide-react";
import type { MetalType } from "@prisma/client";
import { db } from "@/lib/db";
import { catalog, type CatalogFilters } from "@/lib/catalog";
import { ProductCard } from "@/components/product-card";

export const metadata = { title: "Shop" };

const s = (v: unknown) => (typeof v === "string" ? v : "");
const KEYS = ["q", "category", "collection", "metal", "purity", "stone", "min", "max", "inStock", "sort"] as const;
type Key = (typeof KEYS)[number];
type Params = Partial<Record<Key, string>>;

/** URL for the current filters with some keys changed (undefined removes a key). */
function hrefWith(current: Params, changes: Params) {
  const sp = new URLSearchParams();
  for (const k of KEYS) {
    const v = k in changes ? changes[k] : current[k];
    if (v) sp.set(k, v);
  }
  const qs = sp.toString();
  return qs ? `/shop?${qs}` : "/shop";
}

const SORTS = [
  { value: "", label: "Newest" },
  { value: "price_asc", label: "Price ↑" },
  { value: "price_desc", label: "Price ↓" },
];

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

  const current: Params = Object.fromEntries(KEYS.map((k) => [k, s(sp[k]) || undefined]));
  const title =
    categories.find((c) => c.slug === f.category)?.name ??
    collections.find((c) => c.slug === f.collection)?.name ??
    (f.q ? `“${f.q}”` : "All jewellery");

  const groups: { key: Key; title: string; options: { value: string; label: string }[] }[] = [
    { key: "category", title: "Category", options: categories.map((c) => ({ value: c.slug, label: c.name })) },
    { key: "collection", title: "Collection", options: collections.map((c) => ({ value: c.slug, label: c.name })) },
    { key: "metal", title: "Metal", options: [{ value: "GOLD", label: "Gold" }, { value: "SILVER", label: "Silver" }, { value: "PLATINUM", label: "Platinum" }] },
    { key: "purity", title: "Purity", options: purities.map((p) => ({ value: p.purity, label: p.purity })) },
    { key: "stone", title: "Stone", options: [{ value: "DIAMOND", label: "Diamond" }, { value: "GEMSTONE", label: "Gemstone" }] },
  ];

  // Chips for every active filter.
  const chips: { label: string; href: string }[] = [];
  for (const g of groups) {
    const v = current[g.key];
    if (v) chips.push({ label: g.options.find((o) => o.value === v)?.label ?? v, href: hrefWith(current, { [g.key]: undefined }) });
  }
  if (f.min || f.max) chips.push({ label: `₹${f.min ?? 0} – ${f.max ? `₹${f.max}` : "any"}`, href: hrefWith(current, { min: undefined, max: undefined }) });
  if (f.inStock) chips.push({ label: "In stock", href: hrefWith(current, { inStock: undefined }) });
  if (f.q) chips.push({ label: `“${f.q}”`, href: hrefWith(current, { q: undefined }) });

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-10 md:px-10 md:py-14">
      {/* Heading */}
      <div className="border-b border-line pb-6">
        <p className="eyebrow text-muted">
          <Link href="/" className="hover:text-ink">Home</Link> <span className="mx-1.5">/</span> Shop
        </p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-serif text-4xl font-medium tracking-[0.04em] uppercase md:text-6xl">{title}</h1>
          <div className="flex items-center gap-5">
            <span className="eyebrow text-muted">{products.length} {products.length === 1 ? "piece" : "pieces"}</span>
            <span className="h-4 w-px bg-line" aria-hidden />
            <nav aria-label="Sort" className="flex items-center gap-4">
              {SORTS.map((o) => {
                const on = (current.sort ?? "") === o.value || (!current.sort && o.value === "") || (current.sort === "new" && o.value === "");
                return (
                  <Link
                    key={o.label}
                    href={hrefWith(current, { sort: o.value || undefined })}
                    aria-current={on ? "true" : undefined}
                    className={`eyebrow pb-0.5 transition-colors ${on ? "border-b border-ink text-ink" : "text-muted hover:text-ink"}`}
                  >
                    {o.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-10 md:grid-cols-[230px_1fr] md:gap-14">
        {/* Filters */}
        <aside>
          <input id="filters-toggle" type="checkbox" className="peer hidden" />
          <label htmlFor="filters-toggle" className="btn-outline w-full cursor-pointer md:hidden">
            <SlidersHorizontal size={14} aria-hidden /> Filters
          </label>
          <div className="mt-6 hidden peer-checked:block md:sticky md:top-24 md:mt-0 md:block">
            <p className="eyebrow flex items-center gap-2 border-b border-ink pb-3 text-ink">
              <SlidersHorizontal size={13} aria-hidden /> Refine
            </p>

            {groups.map((g) =>
              g.options.length === 0 ? null : (
                <details key={g.key} open className="group border-b border-line">
                  <summary className="eyebrow flex cursor-pointer list-none items-center justify-between py-4 text-ink">
                    {g.title}
                    <span className="text-base leading-none font-light text-muted transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <ul className="space-y-1 pb-4">
                    {g.options.map((o) => {
                      const on = current[g.key] === o.value;
                      return (
                        <li key={o.value}>
                          <Link
                            href={hrefWith(current, { [g.key]: on ? undefined : o.value })}
                            aria-current={on ? "true" : undefined}
                            className={`flex items-center gap-3 py-1 text-[13px] transition-colors ${on ? "font-medium text-ink" : "text-muted hover:text-ink"}`}
                          >
                            <span
                              aria-hidden
                              className={`grid size-3.5 place-items-center rounded-full border ${on ? "border-ink" : "border-taupe"}`}
                            >
                              {on && <span className="size-1.5 rounded-full bg-ink" />}
                            </span>
                            {o.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </details>
              ),
            )}

            {/* Price */}
            <details open className="group border-b border-line">
              <summary className="eyebrow flex cursor-pointer list-none items-center justify-between py-4 text-ink">
                Price (₹)
                <span className="text-base leading-none font-light text-muted transition-transform group-open:rotate-45">+</span>
              </summary>
              <form action="/shop" className="pb-5">
                {KEYS.filter((k) => k !== "min" && k !== "max" && current[k]).map((k) => (
                  <input key={k} type="hidden" name={k} value={current[k]} />
                ))}
                <div className="flex items-end gap-3">
                  <input name="min" type="number" min={0} placeholder="Min" aria-label="Minimum price" defaultValue={f.min}
                    className="w-full border-0 border-b border-taupe bg-transparent py-1.5 text-[13px] outline-none placeholder:text-stone-400 focus:border-ink focus:shadow-none" />
                  <span className="pb-1.5 text-muted">–</span>
                  <input name="max" type="number" min={0} placeholder="Max" aria-label="Maximum price" defaultValue={f.max}
                    className="w-full border-0 border-b border-taupe bg-transparent py-1.5 text-[13px] outline-none placeholder:text-stone-400 focus:border-ink focus:shadow-none" />
                </div>
                <button className="btn-primary btn-sm mt-4 w-full">Apply price</button>
              </form>
            </details>

            {/* Availability */}
            <Link
              href={hrefWith(current, { inStock: f.inStock ? undefined : "1" })}
              className="flex items-center justify-between border-b border-line py-4"
            >
              <span className="eyebrow text-ink">In stock only</span>
              <span aria-hidden className={`relative h-5 w-9 rounded-full transition-colors ${f.inStock ? "bg-ink" : "bg-taupe"}`}>
                <span className={`absolute top-0.5 size-4 rounded-full bg-ivory transition-all ${f.inStock ? "left-[18px]" : "left-0.5"}`} />
              </span>
            </Link>

            {chips.length > 0 && (
              <Link href="/shop" className="eyebrow mt-5 inline-flex items-center gap-1.5 text-muted hover:text-ink">
                <X size={12} aria-hidden /> Clear all
              </Link>
            )}
          </div>
        </aside>

        {/* Results */}
        <div>
          {chips.length > 0 && (
            <div className="mb-6 flex flex-wrap items-center gap-2">
              {chips.map((c) => (
                <Link
                  key={c.label}
                  href={c.href}
                  className="eyebrow inline-flex items-center gap-2 rounded-full border border-ink/20 px-3 py-1.5 text-[10px] text-ink transition-colors hover:border-ink"
                >
                  {c.label} <X size={11} aria-hidden />
                </Link>
              ))}
            </div>
          )}
          {products.length === 0 ? (
            <div className="border border-line px-6 py-16 text-center">
              <p className="font-serif text-2xl">Nothing matches these filters</p>
              <Link href="/shop" className="btn-outline mt-5">View all jewellery</Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-3">
              {products.map((p, i) => (
                <ProductCard key={p.slug} p={p} index={i} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
