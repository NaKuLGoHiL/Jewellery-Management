/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { db } from "@/lib/db";
import { catalog } from "@/lib/catalog";
import { currentRates } from "@/lib/pricing";
import { money } from "@/lib/format";
import { ProductCard } from "@/components/product-card";
import { CATEGORY_PHOTO, HERO, photo } from "@/lib/photos";

const SHOWCASE = ["rings", "earrings", "necklaces", "bangles", "pendants"];

function PillLink({ href, children, light }: { href: string; children: React.ReactNode; light?: boolean }) {
  return (
    <Link
      href={href}
      className={`eyebrow group inline-flex h-10 items-center gap-3 rounded-full px-5 transition-colors ${
        light ? "bg-white text-ink hover:bg-ivory" : "bg-ink text-white hover:bg-stone-700"
      }`}
    >
      {children}
      <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

export default async function Home() {
  const [featured, categories, rates] = await Promise.all([
    catalog({ take: 8, inStock: true }),
    db.category.findMany({
      where: { parentId: null },
      include: { _count: { select: { products: { where: { status: "ACTIVE", onlineVisible: true } } } } },
    }),
    currentRates(),
  ]);
  const gold22 = rates.get("GOLD|22K");
  const gold18 = rates.get("GOLD|18K");

  const ordered = [...categories].sort(
    (a, b) => (SHOWCASE.indexOf(a.slug) + 99) % 99 - (SHOWCASE.indexOf(b.slug) + 99) % 99,
  );
  const index = ordered.slice(0, 4);

  return (
    <>
      {/* ───────── Hero ───────── */}
      <section className="relative overflow-hidden bg-taupe text-ink">
        <div className="mx-auto max-w-[1400px] px-5 md:px-10">
          <div className="border-b border-white/40" />
          <h1
            aria-label="Aurum"
            className="animate-fade-in relative z-0 text-center font-serif text-[clamp(4.5rem,17vw,15rem)] leading-[0.95] font-medium tracking-[0.06em] text-white select-none"
          >
            AURUM
          </h1>
          <div className="border-b border-white/40" />

          <div className="relative grid gap-10 pb-14 md:grid-cols-[1fr_minmax(0,1.1fr)_1fr] md:items-end md:pb-16">
            {/* Left: collection */}
            <div className="order-2 md:order-1 md:pb-6">
              <p className="font-serif text-4xl leading-tight tracking-[0.04em] text-white uppercase md:text-5xl">
                Collection
                <br />
                2026
              </p>
              <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-ink/75">
                Heirloom jewellery shaped by hand. Hallmarked gold and certified diamonds, each piece finished in our own
                atelier for the moments you keep.
              </p>
              <div className="mt-6">
                <PillLink href="/shop">Discover</PillLink>
              </div>
              {(gold22 || gold18) && (
                <div className="mt-8 flex gap-8 border-t border-ink/15 pt-4">
                  {gold22 && <Rate label="22K today" value={money(gold22)} />}
                  {gold18 && <Rate label="18K today" value={money(gold18)} />}
                </div>
              )}
            </div>

            {/* Centre: sculptural visual rising into the masthead */}
            <div className="relative order-1 mx-auto w-full max-w-sm md:order-2 md:-mt-[7vw]">
              <div className="animate-scale-in overflow-hidden rounded-t-full bg-stoneware shadow-[0_40px_80px_-40px_rgba(30,29,27,0.45)]">
                <img src={photo(HERO.hand, 900, 1200)} alt="Hand wearing an emerald-cut diamond ring" className="aspect-[3/4] w-full object-cover" />
              </div>
              <div className="absolute -bottom-6 -left-8 w-28 overflow-hidden rounded-full border-4 border-taupe md:w-32">
                <img src={photo(HERO.ring, 300, 300)} alt="" className="aspect-square w-full object-cover" />
              </div>
            </div>

            {/* Right: tagline + category index */}
            <div className="order-3 md:pb-6">
              <p className="font-serif text-xl leading-snug tracking-[0.08em] text-white uppercase md:text-right md:text-2xl">
                A golden touch
                <br />
                for timeless moments
              </p>
              <nav className="mt-8 border-t border-white/50">
                {index.map((c) => (
                  <Link
                    key={c.id}
                    href={`/shop?category=${c.slug}`}
                    className="eyebrow group flex items-center justify-between border-b border-white/50 py-3.5 text-ink transition-colors hover:text-white"
                  >
                    {c.name}
                    <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" aria-hidden />
                  </Link>
                ))}
              </nav>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── About ───────── */}
      <section className="bg-ivory">
        <div className="mx-auto grid max-w-[1400px] gap-12 px-5 py-20 md:grid-cols-2 md:gap-16 md:px-10 md:py-28">
          <div>
            <h2 className="watermark text-[clamp(4rem,11vw,9.5rem)]">
              About
              <br />
              Us
            </h2>
            <div className="mt-10 max-w-md space-y-5 text-[14px] leading-[1.7] text-muted">
              <p>
                We choose every material with care: hallmarked gold, ethically sourced diamonds and coloured stones, each
                checked by our gemmologists before it reaches the bench.
              </p>
              <p>
                Our karigars hand-finish every setting, from the first wax model to the final polish, so each piece is as
                enduring as it is beautiful.
              </p>
              <p>
                Whether it is a bridal set, an anniversary ring or a gift to yourself, we invite you to find the piece that
                will be passed down.
              </p>
            </div>
            <div className="mt-10">
              <PillLink href="/shop?collection=bridal">More about us</PillLink>
            </div>
          </div>

          <div className="flex flex-col gap-10">
            <p className="max-w-md text-[14px] leading-[1.7] text-ink/80 md:ml-auto">
              At Aurum, jewellery is more than an accessory. It is a keepsake of the moments that matter, made with an honest
              price breakup on every piece and a lifetime exchange promise.
            </p>
            <div className="relative ml-auto w-full max-w-md overflow-hidden rounded-t-[12rem] bg-stoneware">
              <img src={photo(HERO.portrait, 900, 1125)} alt="Portrait wearing gold earrings" className="aspect-[4/5] w-full object-cover object-top" />
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Our products ───────── */}
      <section className="bg-ivory">
        <div className="mx-auto max-w-[1400px] px-5 md:px-10">
          <h2 className="watermark text-center text-[clamp(3rem,10.5vw,9.5rem)] whitespace-nowrap">Our Products</h2>
        </div>
        <div className="mx-auto mt-6 grid max-w-[1400px] grid-cols-2 gap-3 px-5 pb-6 md:gap-5 md:px-10 lg:grid-cols-4">
          {index.map((c, i) => (
            <Link
              key={c.id}
              href={`/shop?category=${c.slug}`}
              className="group flex flex-col rounded-sm bg-stoneware p-3 transition-colors duration-300 hover:bg-taupe md:p-5"
            >
              <div className="flex items-baseline justify-between border-b border-ink/15 pb-3">
                <span className="font-serif text-lg tracking-[0.1em] text-ink uppercase md:text-2xl">{c.name}</span>
                <span className="eyebrow text-[10px] text-ink/50">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <div className="mt-4 overflow-hidden rounded-t-full bg-ivory">
                <img
                  src={photo(CATEGORY_PHOTO[c.slug] ?? CATEGORY_PHOTO.rings, 700, 900)}
                  alt={c.name}
                  loading="lazy"
                  className="aspect-[4/5] w-full object-cover saturate-[0.85] transition-transform duration-[1200ms] ease-out group-hover:scale-105"
                />
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="eyebrow text-[10px] text-ink/60">{c._count.products} pieces</span>
                <span className="eyebrow inline-flex items-center gap-1.5 text-[10px] text-ink">
                  Shop <ArrowRight size={13} className="transition-transform group-hover:translate-x-1" aria-hidden />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ───────── New arrivals ───────── */}
      <section className="mx-auto max-w-[1400px] px-5 py-20 md:px-10 md:py-28">
        <div className="mb-10 flex items-end justify-between border-b border-line pb-5">
          <div>
            <p className="eyebrow text-muted">Just arrived</p>
            <h2 className="mt-2 font-serif text-4xl tracking-[0.04em] uppercase md:text-5xl">New arrivals</h2>
          </div>
          <Link href="/shop" className="eyebrow group inline-flex items-center gap-2 text-ink">
            View all <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
          {featured.map((p, i) => (
            <ProductCard key={p.slug} p={p} index={i} />
          ))}
        </div>
      </section>
    </>
  );
}

function Rate({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="eyebrow text-ink/60">{label}</p>
      <p className="mt-1 font-serif text-2xl text-ink tabular-nums">
        {value}
        <span className="text-sm text-ink/60">/g</span>
      </p>
    </div>
  );
}
