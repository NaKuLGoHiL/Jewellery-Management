import Link from "next/link";
import { ViewTransition } from "react";
import { money } from "@/lib/format";
import { ProductImage } from "./product-art";
import { Tilt } from "./motion";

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
    <Link href={`/shop/${p.slug}`} transitionTypes={["nav-forward"]} className="group block">
      <ViewTransition name={`product-${p.slug}`} share="morph" default="none">
        <Tilt max={5} className="aspect-[4/5] overflow-hidden bg-butter">
          <ProductImage
            src={p.image}
            alt={p.name}
            kind={p.categorySlug}
            metal={p.metalType}
            className="absolute inset-0 h-full w-full object-cover mix-blend-multiply transition duration-[1200ms] ease-out group-hover:scale-[1.03]"
          />
          <div className="absolute top-3 left-3 z-10 flex gap-1.5">
            {!p.inStock && <span className="eyebrow bg-olive-deep px-2.5 py-1 text-[9px] text-butter">Sold out</span>}
            {p.hasDiamond && p.inStock && <span className="eyebrow bg-ivory px-2.5 py-1 text-[9px] text-ink">Diamond</span>}
          </div>
          <span className="eyebrow absolute inset-x-0 bottom-0 z-10 translate-y-full bg-olive py-3 text-center text-[10px] text-butter transition-transform duration-500 ease-out group-hover:translate-y-0">
            View piece
          </span>
        </Tilt>
      </ViewTransition>
      <div className="mt-3 flex items-start justify-between gap-3 text-[13px] text-ink">
        <div className="min-w-0">
          <p className="truncate pb-1 leading-snug">
            <span className="nav-link">{p.name}</span>
          </p>
          <p className="text-[11px] text-muted">
            {p.metalType.charAt(0) + p.metalType.slice(1).toLowerCase()} {p.purity}
          </p>
        </div>
        <p className="shrink-0 tabular-nums">{money(p.fromPrice)}</p>
      </div>
    </Link>
  );
}
