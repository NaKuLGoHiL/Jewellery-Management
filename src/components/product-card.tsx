import Link from "next/link";
import { ViewTransition } from "react";
import { Tilt } from "./motion";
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

export function ProductCard({ p, index = 0 }: { p: CardProduct; index?: number }) {
  return (
    <Link
      href={`/shop/${p.slug}`}
      className="group reveal block"
      style={{ animationDelay: `${(index % 4) * 70}ms` }}
    >
      <Tilt className="rounded-2xl" max={8}>
      <ViewTransition name={`product-${p.slug}`} share="morph" default="none">
      <div className="ring-glow sheen relative aspect-square overflow-hidden rounded-2xl bg-cream ring-1 ring-line/60 transition duration-500 group-hover:shadow-[0_24px_50px_-24px_rgba(80,55,15,0.45)]">
        <ProductImage
          src={p.image}
          alt={p.name}
          kind={p.categorySlug}
          metal={p.metalType}
          className="absolute inset-0 h-full w-full transition duration-700 ease-out group-hover:scale-105"
        />
        {p.image2 && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={p.image2}
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full scale-110 object-cover opacity-0 transition duration-700 ease-out group-hover:scale-100 group-hover:opacity-100"
          />
        )}
        <div className="absolute top-3 left-3 z-10 flex gap-1.5">
          {!p.inStock && <span className="rounded-full bg-ink/85 px-2.5 py-1 text-[10px] tracking-wider text-white uppercase">Sold out</span>}
          {p.hasDiamond && p.inStock && <span className="rounded-full bg-white/90 px-2.5 py-1 text-[10px] tracking-wider uppercase backdrop-blur">Diamond</span>}
        </div>
        <span className="absolute inset-x-3 bottom-3 z-10 translate-y-3 rounded-full bg-white/95 py-2 text-center text-xs font-medium tracking-wide opacity-0 shadow-sm backdrop-blur transition duration-500 group-hover:translate-y-0 group-hover:opacity-100">
          View details →
        </span>
      </div>
      </ViewTransition>
      </Tilt>
      <div className="mt-3 px-0.5">
        <p className="text-sm font-medium transition-all duration-300 group-hover:translate-x-1 group-hover:text-gold-700">{p.name}</p>
        <p className="text-xs text-muted capitalize">
          {p.metalType.toLowerCase()} {p.purity}
        </p>
        <p className="mt-1 text-sm font-semibold">{money(p.fromPrice)}</p>
      </div>
    </Link>
  );
}
