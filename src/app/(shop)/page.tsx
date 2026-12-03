/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight, BadgeCheck, Gem, RefreshCcw, ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { catalog } from "@/lib/catalog";
import { currentRates } from "@/lib/pricing";
import { money } from "@/lib/format";
import { ProductCard } from "@/components/product-card";
import { OliveHero } from "@/components/olive-hero";
import { CountUp, Magnetic } from "@/components/motion";
import { ScrubWords, SplitChars } from "@/components/split-text";
import { CATEGORY_PHOTO, COLLECTION_PHOTO, HOME, photo } from "@/lib/photos";

const CATEGORY_ORDER = ["rings", "earrings", "necklaces", "bangles", "pendants"];

const PROMISES = [
  { icon: BadgeCheck, title: "BIS Hallmarked", text: "Every gold piece carries a HUID hallmark." },
  { icon: Gem, title: "Certified Diamonds", text: "IGI & GIA graded, with the report in the box." },
  { icon: RefreshCcw, title: "Lifetime Exchange", text: "Full gold value on every exchange or upgrade." },
  { icon: ShieldCheck, title: "Insured Delivery", text: "Complimentary, fully insured shipping across India." },
];

function Button({ href, children, variant = "dark" }: { href: string; children: React.ReactNode; variant?: "dark" | "light" | "outline" }) {
  const styles = {
    dark: "bg-olive-deep text-butter [--sweep:var(--color-ink)]",
    light: "bg-butter text-ink [--sweep:var(--color-olive-deep)] hover:text-butter",
    outline: "border border-ink/30 text-ink [--sweep:var(--color-olive-deep)] hover:border-olive-deep hover:text-butter",
  }[variant];
  return (
    <Magnetic strength={0.18}>
      <Link href={href} className={`btn-sweep eyebrow inline-flex h-12 items-center gap-3 rounded-full px-7 ${styles}`}>
        {children}
        <span className="btn-arrow">
          <ArrowRight size={14} aria-hidden />
        </span>
      </Link>
    </Magnetic>
  );
}

function SectionHeading({ eyebrow, title, action }: { eyebrow: string; title: string; action?: { href: string; label: string } }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4 md:mb-14">
      <div>
        <p className="eyebrow text-muted">{eyebrow}</p>
        <h2 className="scroll-chars mt-3 font-display text-4xl tracking-[0.02em] text-ink uppercase md:text-6xl">
          <SplitChars text={title} />
        </h2>
      </div>
      {action && (
        <Link href={action.href} className="nav-link eyebrow group inline-flex items-center gap-2 pb-1 text-ink">
          {action.label}
          <ArrowRight size={13} className="transition-transform group-hover:translate-x-1" aria-hidden />
        </Link>
      )}
    </div>
  );
}

export default async function Home() {
  const [bestsellers, categories, collections, rates] = await Promise.all([
    catalog({ take: 8, inStock: true }),
    db.category.findMany({
      where: { parentId: null },
      include: { _count: { select: { products: { where: { status: "ACTIVE", onlineVisible: true } } } } },
    }),
    db.collection.findMany({ orderBy: { name: "asc" } }),
    currentRates(),
  ]);
  const gold24 = rates.get("GOLD|24K");
  const gold22 = rates.get("GOLD|22K");
  const gold18 = rates.get("GOLD|18K");
  const rank = (slug: string) => {
    const i = CATEGORY_ORDER.indexOf(slug);
    return i === -1 ? 99 : i;
  };
  const cats = [...categories].sort((a, b) => rank(a.slug) - rank(b.slug));
  const rateRows = (
    [
      ["24K", gold24],
      ["22K", gold22],
      ["18K", gold18],
    ] as const
  ).filter(([, v]) => v);

  return (
    <>
      {/* ───────── Hero ───────── */}
      <OliveHero
        title="Fine Jewellery"
        left={
          <>
            <p className="eyebrow text-[10px] text-butter">The 2026 collection</p>
            <p className="mt-2">Hallmarked gold and certified diamonds, hand-finished in our own atelier.</p>
            <Link href="/shop" className="nav-link eyebrow pointer-events-auto mt-4 inline-block pb-1 text-[10px] text-butter">
              Shop the catalog
            </Link>
          </>
        }
        right={
          (gold22 || gold18) && (
            <>
              <p className="eyebrow text-[10px] text-butter">Gold today</p>
              {gold22 && <p className="mt-2 tabular-nums">22K · <CountUp value={money(gold22)} duration={1800} />/g</p>}
              {gold18 && <p className="tabular-nums">18K · <CountUp value={money(gold18)} duration={1800} />/g</p>}
            </>
          )
        }
      />

      {/* ───────── Promise strip ───────── */}
      <section className="border-y border-line bg-ivory">
        <div className="mx-auto grid max-w-[1500px] grid-cols-2 lg:grid-cols-4">
          {PROMISES.map(({ icon: Icon, title, text }, i) => (
            <div
              key={title}
              style={{ ["--i" as string]: i }}
              className={`promise-item flex items-start gap-4 px-5 py-7 md:px-8 ${i % 2 === 1 ? "border-l border-line" : ""} ${
                i >= 2 ? "border-t border-line lg:border-t-0" : ""
              } ${i === 2 ? "lg:border-l" : ""}`}
            >
              <Icon size={22} strokeWidth={1.25} className="promise-icon mt-0.5 shrink-0 text-olive" aria-hidden />
              <div>
                <p className="eyebrow text-ink">{title}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ───────── Shop by category ───────── */}
      <section className="mx-auto max-w-[1500px] px-5 py-20 md:px-8 md:py-28">
        <SectionHeading eyebrow="Explore" title="Shop by category" action={{ href: "/shop", label: "All jewellery" }} />
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-5 lg:gap-6">
          {cats.map((c, i) => (
            <Link key={c.id} href={`/shop?category=${c.slug}`} className="wave-item group" style={{ ["--i" as string]: i }}>
              <div className="overflow-clip bg-cream">
                <img
                  src={photo(CATEGORY_PHOTO[c.slug] ?? CATEGORY_PHOTO.rings, 600, 750)}
                  alt={c.name}
                  loading="lazy"
                  className="wave-img aspect-[4/5] w-full object-cover transition-[scale] duration-[1400ms] ease-out group-hover:scale-[1.06]"
                />
              </div>
              <p className="mt-4 text-[13px] font-medium text-ink">
                <span className="nav-link">{c.name}</span>
              </p>
              <p className="eyebrow mt-1 text-[10px] text-muted">{c._count.products} designs</p>
            </Link>
          ))}
        </div>
      </section>

      {/* ───────── Bestsellers ───────── */}
      <section className="bg-butter">
        <div className="mx-auto max-w-[1500px] px-5 py-20 md:px-8 md:py-28">
          <SectionHeading eyebrow="Most loved" title="Bestsellers" action={{ href: "/shop", label: "Shop all" }} />
          <div className="drift-cols grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-4 md:pb-10">
            {bestsellers.map((p, i) => (
              <ProductCard key={p.slug} p={p} index={i} />
            ))}
          </div>
        </div>
      </section>

      {/* ───────── Bridal edit ───────── */}
      <section className="grid bg-olive text-butter md:grid-cols-2">
        <div className="expand-frame relative min-h-[70svh] overflow-clip">
          <img
            src={photo(HOME.bridal, 1400, 1600)}
            alt="Bride wearing a gold temple necklace"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover object-top"
          />
        </div>
        <div className="flex flex-col justify-center px-5 py-16 md:px-16 lg:px-24">
          <p className="eyebrow text-butter/70">The Bridal Edit</p>
          <h2 className="mt-4 font-display text-[clamp(2.5rem,4.8vw,4.5rem)] leading-[1.02] text-butter uppercase">
            <ScrubWords text="For the day you will remember always." />
          </h2>
          <p className="mt-6 max-w-md text-[15px] leading-[1.7] text-butter/80">
            Polki rani haars, temple necklaces and solitaires, made to order in our atelier. Book a private bridal
            consultation at your nearest boutique.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button href="/shop?collection=bridal" variant="light">Explore bridal</Button>
            <Button href="/shop?collection=heritage">
              Heritage gold
            </Button>
          </div>
        </div>
      </section>

      {/* ───────── Collections: pinned horizontal gallery ───────── */}
      {collections.length > 0 && (
        <section className="coll-pin">
          <div className="coll-sticky py-16 md:py-0">
            <div className="coll-track items-stretch gap-5 px-5 md:gap-8 md:px-8">
              <div className="flex w-[78vw] shrink-0 flex-col justify-end pr-4 sm:w-[46vw] md:w-[30vw]">
                <p className="eyebrow text-muted">Curated</p>
                <h2 className="scroll-chars mt-3 font-display text-5xl leading-[0.95] text-ink uppercase md:text-7xl">
                  <SplitChars text="Our collections" />
                </h2>
                <p className="mt-5 max-w-sm text-[15px] leading-[1.7] text-muted">
                  Three edits from one atelier, from bridal heirlooms to everyday diamonds.
                </p>
                <div className="mt-8 h-px w-40 bg-line">
                  <div className="coll-progress h-full bg-ink" />
                </div>
              </div>
              {collections.map((c, i) => (
                <Link
                  key={c.id}
                  href={`/shop?collection=${c.slug}`}
                  className="group relative block w-[78vw] shrink-0 overflow-clip bg-cream sm:w-[46vw] md:h-[68svh] md:w-[34vw]"
                >
                  <img
                    src={photo(COLLECTION_PHOTO[c.slug] ?? HOME.boutique, 1000, 1200)}
                    alt={c.name}
                    loading="lazy"
                    className="coll-img aspect-[4/5] h-full w-full object-cover transition-[scale] duration-[1400ms] ease-out group-hover:scale-[1.04] md:aspect-auto"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-olive-deep/75 via-olive-deep/0 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-7 text-white">
                    <p className="eyebrow text-[10px] text-white/70">
                      0{i + 1} / 0{collections.length}
                    </p>
                    <p className="mt-2 font-display text-4xl uppercase">{c.name}</p>
                    <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-white/80">{c.description}</p>
                    <p className="eyebrow mt-4 inline-flex items-center gap-2 text-white">
                      Discover <ArrowRight size={13} className="transition-transform duration-500 group-hover:translate-x-1.5" aria-hidden />
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ───────── Craft & rates ───────── */}
      <section className="relative overflow-clip bg-olive-deep text-butter">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-8">
          <p className="watermark-drift font-display text-[17vw] leading-none whitespace-nowrap text-butter/[0.05] uppercase">
            Aurum Atelier · Aurum Atelier
          </p>
        </div>
        <div className="relative mx-auto grid max-w-[1500px] gap-12 px-5 py-20 md:grid-cols-[1.2fr_1fr] md:gap-20 md:px-8 md:py-24">
          <div>
            <p className="eyebrow text-butter/70">From sketch to heirloom</p>
            <h2 className="mt-4 font-display text-4xl leading-tight uppercase md:text-5xl">
              One atelier. Every piece tracked from design to your door.
            </h2>
            <p className="mt-6 max-w-lg text-[15px] leading-[1.7] text-white/65">
              Each design is drawn in CAD, cast and hand-finished by our karigars, then hallmarked, certified and tagged
              before it reaches you, so you always know exactly what you are buying.
            </p>
            <ol className="mt-10 grid grid-cols-2 gap-6 sm:grid-cols-4">
              {["Designed", "Crafted", "Certified", "Delivered"].map((step, i) => (
                <li key={step} className="relative pt-4" style={{ ["--i" as string]: i }}>
                  <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-white/10" />
                  <span aria-hidden className="step-line absolute inset-x-0 top-0 h-px bg-butter/70" />
                  <p className="step-num font-display text-3xl text-olive">0{i + 1}</p>
                  <p className="eyebrow mt-1 text-[10px] text-white/80">{step}</p>
                </li>
              ))}
            </ol>
          </div>
          {rateRows.length > 0 && (
            <div className="self-center border border-white/15 p-8 md:p-10">
              <p className="eyebrow text-white/60">Today&apos;s gold rate</p>
              <dl className="mt-6 divide-y divide-white/10">
                {rateRows.map(([k, v]) => (
                  <div key={k} className="flex items-baseline justify-between py-4">
                    <dt className="eyebrow text-white/70">{k} gold</dt>
                    <dd className="font-serif text-3xl tabular-nums">
                      <CountUp value={money(v)} />
                      <span className="text-sm text-white/50"> /g</span>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-xs text-white/45">Updated daily. Final price includes making charges and GST.</p>
            </div>
          )}
        </div>
      </section>

      {/* ───────── Boutique band ───────── */}
      <section className="mx-auto grid max-w-[1500px] items-center gap-10 px-5 py-20 md:grid-cols-2 md:px-8 md:py-28">
        <div className="diag-reveal overflow-clip bg-cream">
          <img
            src={photo(HOME.boutique, 1200, 900)}
            alt="Gold necklace set on display at an Aurum boutique"
            loading="lazy"
            className="glide-img aspect-[4/3] w-full object-cover"
          />
        </div>
        <div className="md:pl-10">
          <p className="eyebrow text-muted">Visit us</p>
          <h2 className="mt-4 font-display text-4xl uppercase md:text-5xl">Experience Aurum in person</h2>
          <p className="mt-5 max-w-md text-[15px] leading-[1.7] text-muted">
            Try on any piece, check its hallmark and certificate, and get expert advice from our consultants at our
            boutiques in Mumbai and Pune.
          </p>
          <dl className="mt-8 grid max-w-md grid-cols-2 gap-6 border-t border-line pt-6">
            <div>
              <dt className="eyebrow text-ink">Bandra, Mumbai</dt>
              <dd className="mt-1 text-[13px] text-muted">Open daily, 11am – 9pm</dd>
            </div>
            <div>
              <dt className="eyebrow text-ink">Pune</dt>
              <dd className="mt-1 text-[13px] text-muted">Open daily, 11am – 9pm</dd>
            </div>
          </dl>
          <div className="mt-9">
            <Button href="/shop" variant="outline">
              Browse online
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
