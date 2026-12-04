import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { computePrice, currentRates } from "@/lib/pricing";
import { availability, getWishlist } from "@/lib/shop";
import { catalog } from "@/lib/catalog";
import { grams, label, money } from "@/lib/format";
import { ProductGallery } from "@/components/product-gallery";
import { SplitWords } from "@/components/split-text";
import { ProductCard } from "@/components/product-card";
import { ActionForm, Submit } from "@/components/action-form";
import { addToCart, toggleWishlist } from "../../actions";

export async function generateMetadata(props: PageProps<"/shop/[slug]">) {
  const { slug } = await props.params;
  const p = await db.product.findUnique({ where: { slug }, select: { name: true } });
  return { title: p?.name ?? "Product" };
}

export default async function ProductPage(props: PageProps<"/shop/[slug]">) {
  const { slug } = await props.params;
  const sp = await props.searchParams;
  const p = await db.product.findUnique({
    where: { slug },
    include: {
      category: true,
      collection: true,
      images: { orderBy: { sortOrder: "asc" } },
      variants: { where: { active: true }, include: { stones: true }, orderBy: { netWeight: "asc" } },
    },
  });
  if (!p || p.status !== "ACTIVE" || !p.onlineVisible || p.variants.length === 0) notFound();

  const [rates, avail, wish] = await Promise.all([currentRates(), availability(p.variants.map((v) => v.id)), getWishlist()]);
  const selected = p.variants.find((v) => v.id === sp.v) ?? p.variants.find((v) => (avail.get(v.id) ?? 0) > 0) ?? p.variants[0];
  const price = computePrice(rates, p, selected.netWeight, selected.stones);
  const stock = avail.get(selected.id) ?? 0;
  const related = (await catalog({ category: p.category.slug, take: 5, inStock: true })).filter((c) => c.slug !== p.slug).slice(0, 4);
  const wished = wish.includes(p.id);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <p className="mb-4 text-xs text-muted">
        <Link href="/" transitionTypes={["nav-back"]} className="nav-link">Home</Link> / <Link href={`/shop?category=${p.category.slug}`} transitionTypes={["nav-back"]} className="nav-link">{p.category.name}</Link> / {p.name}
      </p>
      <div className="grid gap-10 md:grid-cols-2">
        <div className="md:sticky md:top-32 md:self-start">
          <ProductGallery
            images={p.images.map((i) => ({ url: i.url, alt: i.alt }))}
            name={p.name}
            kind={p.category.slug}
            metal={p.metalType}
            slug={p.slug}
          />
        </div>

        <div className="animate-fade-up" style={{ ["--d" as string]: "120ms" }}>
          {p.collection && <p className="text-xs tracking-[0.25em] text-gold-700 uppercase">{p.collection.name}</p>}
          <h1 className="mt-1 font-display text-5xl leading-none"><SplitWords text={p.name} delay={150} /></h1>
          <p className="mt-1 text-sm text-muted">
            {label(p.metalType)} {p.purity} · Product code {p.code}
          </p>
          <p className="mt-4 text-3xl">{money(price.total)}</p>
          <p className="text-xs text-muted">Inclusive of 3% GST · price updates with today&apos;s metal rate</p>

          {p.variants.length > 1 && (
            <div className="mt-6">
              <p className="field-label">Size</p>
              <div className="flex flex-wrap gap-2">
                {p.variants.map((v) => {
                  const out = (avail.get(v.id) ?? 0) === 0;
                  return (
                    <Link
                      key={v.id}
                      href={`?v=${v.id}`}
                      scroll={false}
                      className={`rounded-md border px-3 py-1.5 text-sm ${
                        v.id === selected.id ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink"
                      } ${out ? "line-through opacity-50" : ""}`}
                    >
                      {v.size ?? v.sku}
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-6">
            {stock > 0 ? (
              <p className="text-sm text-emerald-700">{stock <= 2 ? `Only ${stock} left` : "In stock"} · ships in 2–4 days</p>
            ) : (
              <p className="text-sm text-red-700">Currently sold out in this size</p>
            )}
            <div className="mt-3 flex gap-2">
              <ActionForm action={addToCart} className="flex-1">
                <input type="hidden" name="variantId" value={selected.id} />
                <Submit className="btn-primary w-full rounded-full py-3">{stock > 0 ? "Add to bag" : "Sold out"}</Submit>
              </ActionForm>
              <form action={toggleWishlist}>
                <input type="hidden" name="productId" value={p.id} />
                <button className="btn-outline rounded-full py-3" aria-label="Toggle wishlist">{wished ? "♥ Saved" : "♡ Save"}</button>
              </form>
            </div>
          </div>

          <div className="mt-8 rounded-lg border border-line bg-white p-4 text-sm">
            <p className="mb-2 font-medium">Price breakup</p>
            <dl className="stagger space-y-1">
              <div className="flex justify-between"><dt>{p.purity} {label(p.metalType).toLowerCase()} · {grams(selected.netWeight)} @ {money(price.ratePerGram)}/g</dt><dd>{money(price.metalValue)}</dd></div>
              <div className="flex justify-between"><dt>Making charges</dt><dd>{money(price.makingCharge)}</dd></div>
              {price.stoneValue > 0 && <div className="flex justify-between"><dt>Diamonds & stones</dt><dd>{money(price.stoneValue)}</dd></div>}
              <div className="flex justify-between"><dt>GST (3%)</dt><dd>{money(price.tax)}</dd></div>
              <div className="flex justify-between border-t border-line pt-1 font-semibold"><dt>Total</dt><dd>{money(price.total)}</dd></div>
            </dl>
          </div>

          <div className="mt-6 text-sm">
            <p className="mb-2 font-medium">Product details</p>
            <dl className="grid grid-cols-2 gap-y-1">
              <dt className="text-muted">Gross weight</dt><dd>{grams(selected.grossWeight)}</dd>
              <dt className="text-muted">Metal weight</dt><dd>{grams(selected.netWeight)}</dd>
              <dt className="text-muted">Hallmark</dt><dd>{p.hallmarkRequired ? "BIS hallmarked with HUID" : "—"}</dd>
              {selected.stones.map((st) => (
                <div key={st.id} className="col-span-2 grid grid-cols-2">
                  <dt className="text-muted">{st.name}</dt>
                  <dd>{st.count} pcs · {Number(st.caratWeight).toFixed(2)} ct{st.clarity && ` · ${st.clarity}`}{st.color && ` ${st.color}`}</dd>
                </div>
              ))}
            </dl>
            {p.description && <p className="mt-4 leading-relaxed text-muted">{p.description}</p>}
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 font-display text-4xl"><em className="italic">Y</em>ou may also like.</h2>
          <div className="cascade grid grid-cols-2 gap-6 md:grid-cols-4">{related.map((r, i) => <ProductCard key={r.slug} p={r} index={i} />)}</div>
        </section>
      )}
    </div>
  );
}
