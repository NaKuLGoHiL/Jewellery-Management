import Link from "next/link";
import { db } from "@/lib/db";
import { catalog } from "@/lib/catalog";
import { currentRates } from "@/lib/pricing";
import { money } from "@/lib/format";
import { ProductCard } from "@/components/product-card";
import { SplitWords } from "@/components/split-text";
import { CountUp, Magnetic, Spotlight, Tilt } from "@/components/motion";

const JOURNEY = [
  { step: "01", title: "Designed", text: "Every piece starts as a CAD drawing reviewed by our design council." },
  { step: "02", title: "Crafted", text: "Karigars hand-finish each piece in our own workshop." },
  { step: "03", title: "Certified", text: "BIS hallmark with HUID on gold; IGI or GIA reports for diamonds." },
  { step: "04", title: "Delivered", text: "Insured, tracked shipping, with lifetime exchange." },
];

const SPARKLES = [
  { top: "14%", left: "8%", d: 0 },
  { top: "70%", left: "46%", d: 900 },
  { top: "22%", left: "90%", d: 1600 },
  { top: "82%", left: "92%", d: 400 },
  { top: "48%", left: "52%", d: 2200 },
];

export default async function Home() {
  const [featured, categories, collections, rates] = await Promise.all([
    catalog({ take: 8, inStock: true }),
    db.category.findMany({ where: { parentId: null }, orderBy: { name: "asc" } }),
    db.collection.findMany({
      orderBy: { name: "asc" },
      include: { products: { where: { status: "ACTIVE", onlineVisible: true }, take: 1, include: { images: { take: 1, orderBy: { sortOrder: "asc" } } } } },
    }),
    currentRates(),
  ]);
  const gold22 = rates.get("GOLD|22K");
  const gold18 = rates.get("GOLD|18K");

  return (
    <>
      {/* ───────── Hero ───────── */}
      <Spotlight className="overflow-hidden bg-gradient-to-br from-cream via-ivory to-[#efe4d2]">
      <section className="relative">
        {SPARKLES.map((s, i) => (
          <span
            key={i}
            aria-hidden
            className="twinkle pointer-events-none absolute h-3 w-3 text-gold-500"
            style={{ top: s.top, left: s.left, ["--d" as string]: `${s.d}ms` }}
          >
            <svg viewBox="0 0 20 20" fill="currentColor"><path d="M10 0l2 8 8 2-8 2-2 8-2-8-8-2 8-2z" /></svg>
          </span>
        ))}
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 md:grid-cols-[1.05fr_1fr] md:py-24">
          <div>
            <p className="animate-fade-up text-xs tracking-[0.35em] text-gold-700 uppercase">The Heritage Edit · 2026</p>
            <h1 className="mt-4 font-serif text-5xl leading-[1.05] font-semibold md:text-7xl">
              <SplitWords text="Jewellery made" delay={100} />
              <br />
              <SplitWords text="to be" delay={260} />{" "}
              <span className="word-mask">
                <em className="word-rise text-shimmer font-normal" style={{ ["--d" as string]: "420ms" }}>handed down.</em>
              </span>
            </h1>
            <p className="animate-fade-up mt-5 max-w-md text-muted" style={{ ["--d" as string]: "240ms" }}>
              Hallmarked gold and certified diamonds, designed and crafted in our own workshop, with an honest price breakup on every piece.
            </p>
            <div className="animate-fade-up mt-8 flex flex-wrap gap-3" style={{ ["--d" as string]: "360ms" }}>
              <Magnetic><Link href="/shop" className="btn-primary sheen glow-pulse rounded-full px-7 py-3">Shop the collection</Link></Magnetic>
              <Magnetic><Link href="/shop?collection=bridal" className="btn-outline rounded-full px-7 py-3">Explore Bridal</Link></Magnetic>
            </div>
            <div className="animate-fade-up mt-10 flex gap-8 text-sm" style={{ ["--d" as string]: "480ms" }}>
              {gold22 && (
                <div>
                  <p className="flex items-center gap-1.5 text-[11px] tracking-widest text-muted uppercase"><span className="ping text-emerald-500" />22K gold today</p>
                  <p className="font-serif text-2xl"><CountUp value={money(gold22)} /><span className="text-sm text-muted">/g</span></p>
                </div>
              )}
              {gold18 && (
                <div>
                  <p className="text-[11px] tracking-widest text-muted uppercase">18K gold today</p>
                  <p className="font-serif text-2xl"><CountUp value={money(gold18)} /><span className="text-sm text-muted">/g</span></p>
                </div>
              )}
            </div>
          </div>

          <div className="relative mx-auto aspect-square w-full max-w-lg">
            <div className="animate-scale-in absolute inset-[8%]"><div className="spin-slow h-full w-full rounded-full border border-gold-300/60 border-t-gold-500" /></div>
            <div className="animate-scale-in absolute inset-[18%]" style={{ ["--d" as string]: "150ms" }}><div className="spin-slow-rev h-full w-full rounded-full border border-dashed border-gold-300/50" /></div>
            {/* eslint-disable @next/next/no-img-element */}
            <div className="animate-scale-in absolute top-[6%] left-[18%] w-[62%]" style={{ ["--d" as string]: "200ms" }}>
              <div className="depth-1"><Tilt className="rounded-[2rem]" max={12}><img src="/images/hero/necklace.svg" alt="Bridal polki rani haar" className="animate-float w-full rounded-[2rem] shadow-2xl shadow-gold-700/20" /></Tilt></div>
            </div>
            <div className="animate-scale-in absolute bottom-[4%] left-0 w-[40%]" style={{ ["--d" as string]: "400ms" }}>
              <div className="depth-2"><img src="/images/hero/ring.svg" alt="Cocktail emerald ring" className="animate-float w-full rounded-3xl shadow-xl shadow-gold-700/20" style={{ ["--d" as string]: "1.2s", ["--r" as string]: "-6deg" }} /></div>
            </div>
            <div className="animate-scale-in absolute right-0 bottom-[12%] w-[38%]" style={{ ["--d" as string]: "550ms" }}>
              <div className="depth-3"><img src="/images/hero/earrings.svg" alt="Peacock jhumka" className="animate-float w-full rounded-3xl shadow-xl shadow-gold-700/20" style={{ ["--d" as string]: "2.1s", ["--r" as string]: "5deg" }} /></div>
            </div>
            {/* eslint-enable @next/next/no-img-element */}
          </div>
        </div>
      </section>
      </Spotlight>

      {/* ───────── Trust ticker ───────── */}
      <div className="overflow-hidden border-y border-line bg-white py-3">
        <div className="marquee gap-12 text-xs tracking-[0.3em] whitespace-nowrap text-muted uppercase">
          {[0, 1].map((k) => (
            <div key={k} className="flex shrink-0 gap-12" aria-hidden={k === 1}>
              {["BIS hallmarked gold", "IGI & GIA certified", "Lifetime exchange", "Insured delivery", "Transparent price breakup", "Crafted in-house"].map((t) => (
                <span key={t} className="flex items-center gap-12">{t}<span className="text-gold-500">✦</span></span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ───────── Categories ───────── */}
      <section className="mx-auto max-w-7xl px-4 py-20">
        <div className="reveal text-center">
          <p className="text-xs tracking-[0.3em] text-gold-700 uppercase">Find your piece</p>
          <h2 className="heading-line mt-2 font-serif text-4xl font-semibold after:!left-1/2 after:-translate-x-1/2">Shop by category</h2>
        </div>
        <div className="mt-10 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((c) => (
            <Link key={c.id} href={`/shop?category=${c.slug}`} className="group reveal-zoom text-center">
              <div className="relative mx-auto aspect-square">
              <span aria-hidden className="absolute -inset-2 rounded-full border border-dashed border-gold-500/0 transition-colors duration-500 group-hover:border-gold-500/70 group-hover:[animation:spin-slow_12s_linear_infinite]" />
              <div className="sheen h-full overflow-hidden rounded-full ring-1 ring-line transition duration-500 group-hover:-translate-y-1 group-hover:shadow-xl group-hover:shadow-gold-700/20">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/images/categories/${c.slug}.svg`} alt={c.name} className="h-full w-full object-cover transition duration-700 group-hover:scale-110 group-hover:rotate-3" />
              </div>
              </div>
              <p className="link-grow mx-auto mt-3 inline-block text-sm tracking-[0.2em] uppercase">{c.name}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* ───────── New arrivals ───────── */}
      <section className="mx-auto max-w-7xl px-4 pb-6">
        <div className="reveal mb-8 flex items-end justify-between">
          <div>
            <p className="text-xs tracking-[0.3em] text-gold-700 uppercase">Just in</p>
            <h2 className="heading-line mt-2 font-serif text-4xl font-semibold">New arrivals</h2>
          </div>
          <Link href="/shop" className="link-grow text-sm text-gold-700">View all →</Link>
        </div>
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          {featured.map((p, i) => <ProductCard key={p.slug} p={p} index={i} />)}
        </div>
      </section>

      {/* ───────── Collections ───────── */}
      {collections.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-20">
          <h2 className="reveal mb-10"><span className="heading-line font-serif text-4xl font-semibold">Collections</span></h2>
          <div className="grid gap-5 md:grid-cols-3">
            {collections.map((c) => (
              <Link key={c.id} href={`/shop?collection=${c.slug}`} className="group lift reveal-clip relative block aspect-[4/5] overflow-hidden rounded-3xl bg-cream">
                {c.products[0]?.images[0] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.products[0].images[0].url} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-1000 group-hover:scale-110" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                  <p className="font-serif text-3xl transition-transform duration-500 group-hover:-translate-y-1">{c.name}</p>
                  <p className="mt-1 max-h-0 overflow-hidden text-sm text-white/80 opacity-0 transition-all duration-500 group-hover:max-h-20 group-hover:opacity-100">{c.description}</p>
                  <p className="mt-3 inline-flex items-center gap-2 text-xs tracking-[0.25em] text-gold-100 uppercase">Explore <span className="transition-transform duration-500 group-hover:translate-x-2">→</span></p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ───────── Journey ───────── */}
      <section className="relative overflow-hidden bg-ink py-20 text-white">
        <div aria-hidden className="parallax-slow pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-gold-500/10 blur-3xl" />
        <div className="mx-auto max-w-7xl px-4">
          <div className="reveal max-w-xl">
            <p className="text-xs tracking-[0.3em] text-gold-300 uppercase">From sketch to heirloom</p>
            <h2 className="mt-2 font-serif text-4xl font-semibold">One workshop. Every step tracked.</h2>
            <p className="mt-3 text-sm text-stone-400">Each piece carries its own tag from the first CAD drawing to your doorstep.</p>
          </div>
          <ol className="mt-12 grid gap-8 md:grid-cols-4">
            {JOURNEY.map((j) => (
              <li key={j.step} className="reveal group relative pt-6">
                <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-white/15" />
                <span aria-hidden className="reveal-line absolute inset-x-0 top-0 h-px bg-gradient-to-r from-gold-300 to-transparent" />
                <p className="font-serif text-5xl text-gold-300/40 transition-colors duration-500 group-hover:text-gold-300 group-hover:[text-shadow:0_0_24px_rgba(220,188,114,0.6)]">{j.step}</p>
                <p className="mt-3 text-lg font-medium">{j.title}</p>
                <p className="mt-1 text-sm text-stone-400">{j.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
