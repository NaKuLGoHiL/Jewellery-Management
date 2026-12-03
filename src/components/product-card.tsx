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

export function ProductCard({ p }: { p: CardProduct; index?: number }) {
  return (
    <Link href={`/shop/${p.slug}`} className="group block">
      <ViewTransition name={`product-${p.slug}`} share="morph" default="none">
        <div className="relative aspect-[4/5] overflow-hidden bg-cream">
          <ProductImage
            src={p.image}
            alt={p.name}
            kind={p.categorySlug}
            metal={p.metalType}
            className="absolute inset-0 h-full w-full object-cover transition duration-[1200ms] ease-out group-hover:scale-[1.03]"
          />
          {p.image2 && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={p.image2}
              alt=""
              aria-hidden
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-700 ease-out group-hover:opacity-100"
            />
          )}
          <div className="absolute top-3 left-3 z-10 flex gap-1.5">
            {!p.inStock && <span className="eyebrow bg-ink px-2.5 py-1 text-[9px] text-white">Sold out</span>}
            {p.hasDiamond && p.inStock && <span className="eyebrow bg-ivory/95 px-2.5 py-1 text-[9px] text-ink">Diamond</span>}
          </div>
          <span className="eyebrow absolute inset-x-0 bottom-0 z-10 translate-y-full bg-ivory/95 py-3 text-center text-[10px] text-ink transition-transform duration-500 ease-out group-hover:translate-y-0">
            View piece
          </span>
        </div>
      </ViewTransition>
      <div className="mt-4 text-center">
        <p className="font-serif text-lg leading-snug text-ink">{p.name}</p>
        <p className="eyebrow mt-1 text-[10px] text-muted">
          {p.metalType.charAt(0) + p.metalType.slice(1).toLowerCase()} {p.purity}
        </p>
        <p className="mt-2 text-sm font-medium text-ink tabular-nums">{money(p.fromPrice)}</p>
      </div>
    </Link>
  );
}
