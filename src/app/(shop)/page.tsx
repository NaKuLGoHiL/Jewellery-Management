/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight, BadgeCheck, Gem, RefreshCcw, ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { catalog } from "@/lib/catalog";
import { currentRates } from "@/lib/pricing";
import { money } from "@/lib/format";
import { ProductCard } from "@/components/product-card";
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
    dark: "bg-ink text-white hover:bg-stone-700",
    light: "bg-ivory text-ink hover:bg-white",
    outline: "border border-ink/30 text-ink hover:border-ink",
  }[variant];
  return (
    <Link href={href} className={`eyebrow group inline-flex h-12 items-center gap-3 rounded-full px-7 transition-colors ${styles}`}>
      {children}
      <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

function SectionHeading({ eyebrow, title, action }: { eyebrow: string; title: string; action?: { href: string; label: string } }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4 md:mb-14">
      <div>
        <p className="eyebrow text-gold-600">{eyebrow}</p>
        <h2 className="mt-3 font-serif text-4xl font-medium tracking-[0.01em] text-ink md:text-5xl">{title}</h2>
      </div>
      {action && (
        <Link href={action.href} className="eyebrow group inline-flex items-center gap-2 border-b border-ink pb-1 text-ink">
          {action.label}
          <ArrowRight size={13} className="transition-transform group-hover:translate-x-1" aria-hidden />
        </Link>
      )}
    </div>
  );
}

function Rate({ label, value }: { label: string; value: unknown }) {
  return (
    <div>
      <p className="eyebrow text-[10px] text-muted">{label}</p>
      <p className="mt-1 font-serif text-2xl text-ink tabular-nums">
        {money(value)}
        <span className="text-sm text-muted">/g</span>
      </p>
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
      <section className="bg-cream">
        <div className="mx-auto grid max-w-[1400px] md:min-h-[calc(100svh-4rem)] md:grid-cols-[5fr_7fr]">
          <div className="order-2 flex flex-col justify-center px-5 py-14 md:order-1 md:px-10 md:py-20 lg:pr-16">
            <p className="eyebrow text-gold-600">The 2026 Collection</p>
            <h1 className="mt-5 font-serif text-[clamp(2.75rem,5.2vw,5rem)] leading-[1.02] font-medium text-ink">
              Crafted to be
              <br />
              <em className="font-normal">treasured</em> for
              <br />
              generations.
            </h1>
            <p className="mt-6 max-w-md text-[15px] leading-[1.7] text-muted">
              Hallmarked gold and certified diamonds, designed and hand-finished in our own atelier, with an honest
              price breakup on every piece.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button href="/shop">Shop the collection</Button>
              <Button href="/shop?collection=bridal" variant="outline">
                Bridal edit
              </Button>
            </div>
            {(gold22 || gold18) && (
              <div className="mt-12 flex items-center gap-8 border-t border-line pt-6">
                {gold22 && <Rate label="22K gold today" value={gold22} />}
                {gold18 && <Rate label="18K gold today" value={gold18} />}
              </div>
            )}
          </div>
          <div className="relative order-1 min-h-[60svh] md:order-2 md:min-h-0">
            <img
              src={photo(HOME.hero, 1600, 1800)}
              alt="Model wearing Aurum gold earrings"
              className="absolute inset-0 h-full w-full object-cover object-[50%_25%]"
            />
          </div>
        </div>
      </section>

      {/* ───────── Promise strip ───────── */}
      <section className="border-y border-line bg-ivory">
        <div className="mx-auto grid max-w-[1400px] grid-cols-2 lg:grid-cols-4">
          {PROMISES.map(({ icon: Icon, title, text }, i) => (
            <div
              key={title}
              className={`flex items-start gap-4 px-5 py-7 md:px-10 ${i % 2 === 1 ? "border-l border-line" : ""} ${
                i >= 2 ? "border-t border-line lg:border-t-0" : ""
              } ${i === 2 ? "lg:border-l" : ""}`}
            >
              <Icon size={22} strokeWidth={1.25} className="mt-0.5 shrink-0 text-gold-600" aria-hidden />
              <div>
                <p className="eyebrow text-ink">{title}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ───────── Shop by category ───────── */}
      <section className="mx-auto max-w-[1400px] px-5 py-20 md:px-10 md:py-28">
        <SectionHeading eyebrow="Explore" title="Shop by category" action={{ href: "/shop", label: "All jewellery" }} />
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-5 lg:gap-6">
          {cats.map((c) => (
            <Link key={c.id} href={`/shop?category=${c.slug}`} className="group text-center">
              <div className="overflow-hidden bg-cream">
                <img
                  src={photo(CATEGORY_PHOTO[c.slug] ?? CATEGORY_PHOTO.rings, 600, 750)}
                  alt={c.name}
                  loading="lazy"
                  className="aspect-[4/5] w-full object-cover transition-transform duration-[1400ms] ease-out group-hover:scale-[1.04]"
                />
              </div>
              <p className="mt-4 font-serif text-xl text-ink">{c.name}</p>
              <p className="eyebrow mt-1 text-[10px] text-muted">{c._count.products} designs</p>
            </Link>
          ))}
        </div>
      </section>

      {/* ───────── Bestsellers ───────── */}
      <section className="bg-cream/60">
        <div className="mx-auto max-w-[1400px] px-5 py-20 md:px-10 md:py-28">
          <SectionHeading eyebrow="Most loved" title="Bestsellers" action={{ href: "/shop", label: "Shop all" }} />
          <div className="grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-4">
            {bestsellers.map((p, i) => (
              <ProductCard key={p.slug} p={p} index={i} />
            ))}
          </div>
        </div>
      </section>

      {/* ───────── Bridal edit ───────── */}
      <section className="grid bg-taupe md:grid-cols-2">
        <div className="relative min-h-[70svh]">
          <img
            src={photo(HOME.bridal, 1400, 1600)}
            alt="Bride wearing a gold temple necklace"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover object-top"
          />
        </div>
        <div className="flex flex-col justify-center px-5 py-16 md:px-16 lg:px-24">
          <p className="eyebrow text-ink/60">The Bridal Edit</p>
          <h2 className="mt-4 font-serif text-[clamp(2.5rem,4.5vw,4.25rem)] leading-[1.05] font-medium text-ink">
            For the day you
            <br />
            will remember always.
          </h2>
          <p className="mt-6 max-w-md text-[15px] leading-[1.7] text-ink/75">
            Polki rani haars, temple necklaces and solitaires, made to order in our atelier. Book a private bridal
            consultation at your nearest boutique.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button href="/shop?collection=bridal">Explore bridal</Button>
            <Button href="/shop?collection=heritage" variant="light">
              Heritage gold
            </Button>
          </div>
        </div>
      </section>

      {/* ───────── Collections ───────── */}
      {collections.length > 0 && (
        <section className="mx-auto max-w-[1400px] px-5 py-20 md:px-10 md:py-28">
          <SectionHeading eyebrow="Curated" title="Our collections" />
          <div className="grid gap-6 md:grid-cols-3">
            {collections.map((c) => (
              <Link key={c.id} href={`/shop?collection=${c.slug}`} className="group">
                <div className="relative overflow-hidden bg-cream">
                  <img
                    src={photo(COLLECTION_PHOTO[c.slug] ?? HOME.boutique, 900, 1100)}
                    alt={c.name}
                    loading="lazy"
                    className="aspect-[4/5] w-full object-cover transition-transform duration-[1400ms] ease-out group-hover:scale-[1.04]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/65 via-ink/0 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-7 text-white">
                    <p className="font-serif text-3xl">{c.name}</p>
                    <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-white/80">{c.description}</p>
                    <p className="eyebrow mt-4 inline-flex items-center gap-2 text-white">
                      Discover <ArrowRight size={13} className="transition-transform group-hover:translate-x-1" aria-hidden />
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ───────── Craft & rates ───────── */}
      <section className="bg-ink text-white">
        <div className="mx-auto grid max-w-[1400px] gap-12 px-5 py-20 md:grid-cols-[1.2fr_1fr] md:gap-20 md:px-10 md:py-24">
          <div>
            <p className="eyebrow text-gold-300">From sketch to heirloom</p>
            <h2 className="mt-4 font-serif text-4xl leading-tight font-medium md:text-5xl">
              One atelier. Every piece tracked from design to your door.
            </h2>
            <p className="mt-6 max-w-lg text-[15px] leading-[1.7] text-white/65">
              Each design is drawn in CAD, cast and hand-finished by our karigars, then hallmarked, certified and tagged
              before it reaches you, so you always know exactly what you are buying.
            </p>
            <ol className="mt-10 grid grid-cols-2 gap-6 sm:grid-cols-4">
              {["Designed", "Crafted", "Certified", "Delivered"].map((step, i) => (
                <li key={step} className="border-t border-white/15 pt-4">
                  <p className="font-serif text-2xl text-gold-300">0{i + 1}</p>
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
                      {money(v)}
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
      <section className="mx-auto grid max-w-[1400px] items-center gap-10 px-5 py-20 md:grid-cols-2 md:px-10 md:py-28">
        <div className="overflow-hidden bg-cream">
          <img
            src={photo(HOME.boutique, 1200, 900)}
            alt="Gold necklace set on display at an Aurum boutique"
            loading="lazy"
            className="aspect-[4/3] w-full object-cover"
          />
        </div>
        <div className="md:pl-10">
          <p className="eyebrow text-gold-600">Visit us</p>
          <h2 className="mt-4 font-serif text-4xl font-medium md:text-5xl">Experience Aurum in person</h2>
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
