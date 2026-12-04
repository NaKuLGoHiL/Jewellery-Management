import Link from "next/link";
import { ViewTransition } from "react";
import { money } from "@/lib/format";
import { ProductImage } from "./product-art";

export type CardProduct = {
  slug: string;
  name: string;
  metalType: string;
  purity: string;
  categorySlug: string;
  image?: string | null;
  image2?: string | null;
  fromPrice: number;
  inStock: boolean;
  hasDiamond: boolean;
};

const SWATCH: Record<string, string[]> = {
  GOLD: ["#d4ae62", "#e3c79a"],
  PLATINUM: ["#d9d9d6", "#b9b9b5"],
  SILVER: ["#cfd0cf", "#a9aaa9"],
};

const cap = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

export function ProductCard({ p, badge }: { p: CardProduct; index?: number; badge?: string }) {
  const tag = !p.inStock ? "Sold out" : badge ?? (p.hasDiamond ? "Diamond" : null);
  const category = cap(p.categorySlug.replace(/-/g, " ")).replace(/s$/, "");
  return (
    <Link href={`/shop/${p.slug}`} transitionTypes={["nav-forward"]} className="group block">
      <ViewTransition name={`product-${p.slug}`} share="morph" default="none">
        <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-cream">
          <ProductImage
            src={p.image}
            alt={p.name}
            kind={p.categorySlug}
            metal={p.metalType}
            className="absolute inset-0 h-full w-full object-cover transition duration-[1200ms] ease-out group-hover:scale-[1.04]"
          />
          {tag && (
            <span className="absolute top-3 left-3 z-10 rounded-full bg-butter/90 px-2.5 py-1 text-[9px] font-semibold tracking-[0.12em] text-ink uppercase backdrop-blur">
              {tag}
            </span>
          )}
          <span className="absolute inset-x-3 bottom-3 z-10 translate-y-3 rounded-full bg-olive-deep/90 py-2.5 text-center text-[10px] font-semibold tracking-[0.14em] text-butter uppercase opacity-0 backdrop-blur transition duration-500 ease-out group-hover:translate-y-0 group-hover:opacity-100">
            View piece — {money(p.fromPrice)}
          </span>
        </div>
      </ViewTransition>
      <div className="mt-3 flex items-baseline justify-between gap-3">
        <p className="truncate font-display text-[1.2rem] leading-tight text-ink">{p.name}</p>
        <p className="shrink-0 text-[12px] font-medium text-ink tabular-nums">{money(p.fromPrice)}</p>
      </div>
      <div className="mt-1 flex items-center justify-between gap-3 text-[11px] text-muted">
        <p className="truncate">
          {cap(p.metalType)} · {p.purity} · {category}
        </p>
        <span className="flex shrink-0 gap-1" aria-hidden>
          {(SWATCH[p.metalType] ?? SWATCH.GOLD).map((c) => (
            <span key={c} className="size-2 rounded-full" style={{ background: c }} />
          ))}
        </span>
      </div>
    </Link>
  );
}
