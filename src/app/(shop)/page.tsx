/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { db } from "@/lib/db";
import { catalog } from "@/lib/catalog";
import { currentRates } from "@/lib/pricing";
import { money } from "@/lib/format";
import { ProductCard } from "@/components/product-card";
import { OrbitHero } from "@/components/orbit-hero";
import { Showcase } from "@/components/showcase";
import { Display } from "@/components/display";
import { ATELIER, photo } from "@/lib/photos";

const cap = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

export default async function Home() {
  const [products, newest, collections, rates] = await Promise.all([
    catalog({ take: 10, inStock: true }),
    catalog({ take: 1, sort: "new" }),
    db.collection.findMany({ orderBy: { name: "asc" } }),
    currentRates(),
  ]);
  const gold22 = rates.get("GOLD|22K");
  const gold18 = rates.get("GOLD|18K");

  const featured = products.slice(0, 5).map((p) => ({
    slug: p.slug,
    name: p.name,
    image: p.image ?? null,
    price: money(p.fromPrice),
    spec: `${cap(p.metalType)} ${p.purity} · ${cap(p.categorySlug.replace(/-/g, " ")).replace(/s$/, "")}${p.hasDiamond ? " · Diamond" : ""}`,
  }));
  const edit = products.slice(0, 5);
  const newSlug = newest[0]?.slug;

  const collectionCards = [
    ...collections.map((c) => ({ href: `/shop?collection=${c.slug}`, name: c.name, img: ATELIER.collections[c.slug] ?? ATELIER.collections.all })),
    { href: "/shop", name: "All jewellery", img: ATELIER.collections.all },
  ].slice(0, 4);

  return (
    <>
      {/* ───────── Orbit hero ───────── */}
      <OrbitHero
        items={ATELIER.orbit}
        title={"Gold\nfor everyday\nrituals."}
        caption="Hallmarked gold and certified diamonds, finished by hand in our own atelier."
      />

      {/* ───────── Scroll reveal: inset card opens to full bleed ───────── */}
      <section className="reveal-pin relative md:h-[180svh]">
        <div className="md:sticky md:top-0 md:h-svh">
          <div className="reveal-frame relative h-[86svh] overflow-hidden md:h-full">
            <img
              src={photo(ATELIER.reveal, 2000, 1400)}
              alt="Model wearing a chunky gold chain"
              className="reveal-img absolute inset-0 size-full object-cover object-[50%_30%]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/45 via-black/10 to-transparent" />
            <div className="relative mx-auto flex h-full max-w-[1500px] flex-col justify-center px-5 text-butter md:px-8">
              <h2 className="reveal-copy font-display text-[clamp(3rem,6vw,5.6rem)] leading-[0.95]">
                <Display text={"Made by hand,\nworn every day."} />
              </h2>
            </div>
            <div className="absolute inset-x-0 bottom-0 mx-auto flex max-w-[1500px] items-end justify-between gap-6 px-5 pb-8 text-[13px] text-butter md:px-8">
              <p className="max-w-[16rem]">Cast, set and polished by our karigars, in small batches.</p>
              <Link href="/shop" className="nav-link font-display tracking-[0.06em] whitespace-nowrap uppercase">
                Shop the catalog ↳
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Collections ───────── */}
      <section id="collections" className="mx-auto max-w-[1500px] scroll-mt-16 px-5 pt-20 pb-24 md:px-8 md:pt-28">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <h2 className="rise-in font-display text-[clamp(2.4rem,4.2vw,3.6rem)] leading-[0.98] text-ink">
            <Display text={`${collectionCards.length === 4 ? "Four" : "Our"} Collections.\nEndless Stories.`} />
          </h2>
          <p className="max-w-xs text-right text-[13px] leading-relaxed text-muted">
            Every piece is designed, cast and finished in our own atelier, in small batches.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {collectionCards.map((c, i) => (
            <Link
              key={c.href}
              href={c.href}
              className={`rise-in group relative block overflow-hidden rounded-xl bg-cream ${i % 2 === 0 ? "sm:aspect-[5/3]" : "sm:aspect-[5/3]"} aspect-[4/3]`}
            >
              <img
                src={photo(c.img, 1200, 760)}
                alt={c.name}
                loading="lazy"
                className="absolute inset-0 size-full object-cover transition-[scale] duration-[1400ms] ease-out group-hover:scale-[1.05]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
              <p className="absolute bottom-5 left-5 font-display text-2xl text-butter">
                <em className="italic">{c.name.charAt(0)}</em>
                {c.name.slice(1)}.
              </p>
              <span className="absolute right-5 bottom-6 text-[10px] font-semibold tracking-[0.14em] text-butter uppercase opacity-0 transition duration-500 group-hover:opacity-100">
                Discover ↳
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ───────── Pinned showcase ───────── */}
      {featured.length > 0 && <Showcase items={featured} />}

      {/* ───────── The Edit ───────── */}
      <section className="mx-auto max-w-[1500px] px-5 pt-24 pb-20 md:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
          <h2 className="rise-in font-display text-[clamp(2.4rem,4vw,3.4rem)] leading-none text-ink">
            <Display text="The Edit." />
          </h2>
          <p className="max-w-sm text-right text-[13px] leading-relaxed text-muted">
            Our most-loved pieces this season.
            <br />
            Free resizing and lifetime polishing on every piece.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-5">
          {edit.map((p, i) => (
            <div key={p.slug} className="rise-in" style={{ ["--i" as string]: i }}>
              <ProductCard p={p} badge={i === 0 ? "Bestseller" : p.slug === newSlug ? "New" : undefined} />
            </div>
          ))}
        </div>
        <div className="mt-12 text-center">
          <Link href="/shop" className="nav-link font-display text-[15px] tracking-[0.06em] uppercase">
            View the full catalog ↳
          </Link>
        </div>
      </section>

      {/* ───────── Studio ───────── */}
      <section id="studio" className="mx-auto grid max-w-[1500px] scroll-mt-16 items-center gap-10 px-5 pt-10 pb-28 md:grid-cols-2 md:gap-16 md:px-8">
        <div className="rise-in relative aspect-[4/5] overflow-hidden rounded-xl bg-cream">
          <img src={photo(ATELIER.studio, 1100, 1375)} alt="Gold herringbone chain worn at the collarbone" loading="lazy" className="size-full object-cover" />
          <span className="absolute bottom-4 left-4 rounded-full bg-butter/90 px-3 py-1.5 text-[9px] font-semibold tracking-[0.12em] text-ink uppercase backdrop-blur">
            Herringbone chain · 22K gold · 45 cm
          </span>
        </div>
        <div className="max-w-xl">
          <p className="text-[10px] font-medium tracking-[0.16em] text-muted uppercase">Our atelier</p>
          <h2 className="rise-in mt-4 font-display text-[clamp(2.6rem,4.4vw,3.8rem)] leading-[0.98] text-ink">
            <Display text={"Gold that's meant\nto be worn."} />
          </h2>
          <p className="mt-6 max-w-md text-[14px] leading-relaxed text-ink/80">
            Some jewellery waits in a locker for the big day. Ours is made for every day: honest weights, clean joins and
            gold that only gets better the longer you wear it.
          </p>
          <dl className="mt-10 divide-y divide-line border-y border-line">
            {[
              ["Hallmarked by hand", "Every gold piece carries a BIS HUID hallmark, checked before it leaves the bench."],
              ["Certified stones", "IGI and GIA graded diamonds, with the report in the box."],
              ["Exchanged for life", "Full gold value on every exchange or upgrade, whenever you need it."],
              ...(gold22 || gold18
                ? [["Priced in the open", `Today's gold: ${gold22 ? `22K ${money(gold22)}/g` : ""}${gold22 && gold18 ? " · " : ""}${gold18 ? `18K ${money(gold18)}/g` : ""}. Every price is broken down.`]]
                : []),
            ].map(([k, v]) => (
              <div key={k} className="grid gap-1 py-4 sm:grid-cols-[11rem_1fr] sm:gap-6">
                <dt className="font-display text-[1.05rem] text-ink italic">{k}</dt>
                <dd className="text-[12.5px] leading-relaxed text-muted">{v}</dd>
              </div>
            ))}
          </dl>
          <Link href="/shop?collection=heritage" className="group mt-8 flex items-center gap-4">
            <img src={photo(ATELIER.studioThumb, 160, 160)} alt="" className="size-16 rounded-lg object-cover" />
            <span>
              <span className="block font-display text-[1.4rem] text-ink">
                <em className="italic">K</em>eep them close.
              </span>
              <span className="nav-link mt-1 inline-block border-b border-ink pb-0.5 font-display text-[12px] tracking-[0.06em] uppercase">
                Our heritage ↳
              </span>
            </span>
          </Link>
        </div>
      </section>
    </>
  );
}
