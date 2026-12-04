/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Check, ChevronDown, X } from "lucide-react";
import type { MetalType } from "@prisma/client";
import { db } from "@/lib/db";
import { catalog, type CatalogFilters } from "@/lib/catalog";
import { ProductCard } from "@/components/product-card";
import { Display } from "@/components/display";
import { EDITORIAL, photo } from "@/lib/photos";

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

  const sortLabel = SORTS.find((o) => o.value === (current.sort === "new" ? "" : current.sort ?? ""))?.label ?? "Newest";
  const editorial = chips.length === 0 && products.length >= 8;

  // Interleave editorial model tiles into the product grid.
  type Cell = { kind: "product"; p: (typeof products)[number] } | { kind: "tile"; id: string; big: boolean };
  const cells: Cell[] = [];
  products.forEach((p, i) => {
    if (editorial && i === 4) cells.push({ kind: "tile", id: EDITORIAL.tiles[0], big: true });
    if (editorial && i === 12) {
      cells.push({ kind: "tile", id: EDITORIAL.tiles[1], big: false });
      cells.push({ kind: "tile", id: EDITORIAL.tiles[2], big: false });
    }
    cells.push({ kind: "product", p });
  });

  return (
    <>
      <section className="mx-auto max-w-[1500px] px-5 pt-12 pb-6 md:px-8 md:pt-16">
        <p className="text-[10px] font-medium tracking-[0.16em] text-muted uppercase">
          <Link href="/" transitionTypes={["nav-back"]} className="nav-link hover:text-ink">Home</Link>
          <span className="mx-2">/</span>Catalog
        </p>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-6">
          <h1 className="hero-rise font-display text-[clamp(3rem,6vw,5.4rem)] leading-[0.95] text-ink">
            <Display text={`${title}.`} />
          </h1>
          <p className="max-w-xs text-right text-[13px] leading-relaxed text-muted">
            {products.length} {products.length === 1 ? "piece" : "pieces"} · hallmarked gold &amp; certified diamonds, priced in the open.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-[1500px] px-5 pb-20 md:px-8">
        {/* Filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-5">
          <div className="chip-in flex flex-wrap items-center gap-2">
            {groups.map((g) =>
              g.options.length === 0 ? null : (
                <Dropdown key={g.key} label={g.title} active={!!current[g.key]}>
                  {g.options.map((o) => {
                    const on = current[g.key] === o.value;
                    return (
                      <Link
                        key={o.value}
                        href={hrefWith(current, { [g.key]: on ? undefined : o.value })}
                        aria-current={on ? "true" : undefined}
                        className={`flex items-center justify-between gap-6 px-4 py-2 text-[13px] hover:bg-ivory ${on ? "font-medium text-ink" : "text-muted"}`}
                      >
                        {o.label}
                        {on && <Check size={13} aria-hidden />}
                      </Link>
                    );
                  })}
                </Dropdown>
              ),
            )}
            <Dropdown label="Price" active={!!(f.min || f.max || f.inStock)}>
              <form action="/shop" className="w-64 px-4 py-3">
                {KEYS.filter((k) => k !== "min" && k !== "max" && current[k]).map((k) => (
                  <input key={k} type="hidden" name={k} value={current[k]} />
                ))}
                <div className="flex items-end gap-3">
                  <input name="min" type="number" min={0} placeholder="Min ₹" aria-label="Minimum price" defaultValue={f.min}
                    className="w-full border-0 border-b border-line bg-transparent py-1.5 text-[13px] outline-none focus:border-ink focus:shadow-none" />
                  <span className="pb-1.5 text-muted">–</span>
                  <input name="max" type="number" min={0} placeholder="Max ₹" aria-label="Maximum price" defaultValue={f.max}
                    className="w-full border-0 border-b border-line bg-transparent py-1.5 text-[13px] outline-none focus:border-ink focus:shadow-none" />
                </div>
                <button className="mt-4 h-9 w-full rounded-full bg-olive-deep text-[11px] font-semibold tracking-[0.14em] text-butter uppercase">Apply</button>
              </form>
              <Link
                href={hrefWith(current, { inStock: f.inStock ? undefined : "1" })}
                className="flex items-center justify-between border-t border-line px-4 py-3 text-[13px] text-ink hover:bg-ivory"
              >
                In stock only
                <span aria-hidden className={`relative h-5 w-9 rounded-full transition-colors ${f.inStock ? "bg-olive-deep" : "bg-stone-300"}`}>
                  <span className={`absolute top-0.5 size-4 rounded-full bg-butter transition-all ${f.inStock ? "left-[18px]" : "left-0.5"}`} />
                </span>
              </Link>
            </Dropdown>
          </div>
          <Dropdown label={<>Sort by <span className="font-medium">{sortLabel}</span></>} align="right" plain>
            {SORTS.map((o) => (
              <Link
                key={o.label}
                href={hrefWith(current, { sort: o.value || undefined })}
                className={`block px-4 py-2 text-[13px] hover:bg-ivory ${sortLabel === o.label ? "font-medium text-ink" : "text-muted"}`}
              >
                {o.label}
              </Link>
            ))}
          </Dropdown>
        </div>

        {chips.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-2">
            {chips.map((c) => (
              <Link
                key={c.label}
                href={c.href}
                className="inline-flex items-center gap-2 rounded-full border border-ink/20 px-3 py-1 text-[12px] text-ink transition-colors hover:border-ink"
              >
                {c.label} <X size={11} aria-hidden />
              </Link>
            ))}
            <Link href="/shop" className="ml-1 text-[12px] text-muted underline underline-offset-4 hover:text-ink">Clear all</Link>
          </div>
        )}

        {products.length === 0 ? (
          <div className="rounded-xl bg-butter px-6 py-20 text-center">
            <p className="font-display text-3xl"><em className="italic">N</em>othing matches these filters.</p>
            <Link href="/shop" className="btn-outline mt-6">View all jewellery</Link>
          </div>
        ) : (
          <div className="cascade grid grid-flow-dense grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4 md:gap-x-4">
            {cells.map((c) =>
              c.kind === "product" ? (
                <ProductCard key={c.p.slug} p={c.p} />
              ) : (
                <div key={c.id} className={`tile-reveal relative overflow-clip rounded-xl bg-cream ${c.big ? "col-span-2 md:row-span-2" : "col-span-2"}`}>
                  <img
                    src={photo(c.id, 1200, 1300)}
                    alt="Model wearing Aurum gold jewellery"
                    loading="lazy"
                    className={`h-full w-full object-cover ${c.big ? "aspect-[4/5] md:aspect-auto" : "aspect-[4/3]"}`}
                  />
                </div>
              ),
            )}
          </div>
        )}
      </div>
    </>
  );
}

/** A small olive filter chip that opens a dropdown panel (no JS: native <details>). */
function Dropdown({
  label,
  children,
  active,
  align = "left",
  plain,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  active?: boolean;
  align?: "left" | "right";
  plain?: boolean;
}) {
  return (
    <details className="group relative">
      <summary
        className={`flex h-8 cursor-pointer list-none items-center gap-2 rounded-full px-3.5 text-[11px] font-medium tracking-[0.08em] uppercase transition-colors select-none [&::-webkit-details-marker]:hidden ${
          plain ? "text-ink" : active ? "bg-olive-deep text-butter" : "border border-ink/20 text-ink hover:border-ink"
        }`}
      >
        {label}
        <ChevronDown size={13} className="transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div
        className={`dropdown-panel absolute top-full z-20 mt-2 min-w-48 overflow-hidden rounded-xl border border-line bg-butter py-1 shadow-lg ${
          align === "right" ? "right-0" : "left-0"
        }`}
      >
        {children}
      </div>
    </details>
  );
}
