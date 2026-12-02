import "server-only";
import type { MetalType, Prisma } from "@prisma/client";
import { db } from "./db";
import { computePrice, currentRates } from "./pricing";
import { availability } from "./shop";
import type { CardProduct } from "@/components/product-card";

export type CatalogFilters = {
  q?: string;
  category?: string; // slug
  collection?: string; // slug
  metal?: MetalType;
  purity?: string;
  stone?: "DIAMOND" | "GEMSTONE";
  min?: number;
  max?: number;
  inStock?: boolean;
  sort?: "new" | "price_asc" | "price_desc";
  ids?: string[];
  take?: number;
};

/** Online-visible, active products with live "from" price and availability. */
export async function catalog(f: CatalogFilters): Promise<CardProduct[]> {
  const where: Prisma.ProductWhereInput = {
    status: "ACTIVE",
    onlineVisible: true,
    variants: { some: { active: true, ...(f.stone && { stones: { some: { type: f.stone } } }) } },
    ...(f.ids && { id: { in: f.ids } }),
    ...(f.category && { category: { slug: f.category } }),
    ...(f.collection && { collection: { slug: f.collection } }),
    ...(f.metal && { metalType: f.metal }),
    ...(f.purity && { purity: f.purity }),
    ...(f.q && {
      OR: [
        { name: { contains: f.q, mode: "insensitive" } },
        { description: { contains: f.q, mode: "insensitive" } },
        { category: { name: { contains: f.q, mode: "insensitive" } } },
        { collection: { name: { contains: f.q, mode: "insensitive" } } },
      ],
    }),
  };
  const [products, rates] = await Promise.all([
    db.product.findMany({
      where,
      include: {
        category: true,
        images: { orderBy: { sortOrder: "asc" }, take: 2 },
        variants: { where: { active: true }, include: { stones: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    currentRates(),
  ]);
  const avail = await availability(products.flatMap((p) => p.variants.map((v) => v.id)));

  let cards = products.map((p) => {
    const prices = p.variants.map((v) => computePrice(rates, p, v.netWeight, v.stones).total);
    return {
      slug: p.slug,
      name: p.name,
      metalType: p.metalType,
      purity: p.purity,
      categorySlug: p.category.slug,
      image: p.images[0]?.url,
      image2: p.images[1]?.url,
      fromPrice: Math.min(...prices),
      inStock: p.variants.some((v) => (avail.get(v.id) ?? 0) > 0),
      hasDiamond: p.variants.some((v) => v.stones.some((s) => s.type === "DIAMOND")),
    };
  });

  if (f.min) cards = cards.filter((c) => c.fromPrice >= f.min!);
  if (f.max) cards = cards.filter((c) => c.fromPrice <= f.max!);
  if (f.inStock) cards = cards.filter((c) => c.inStock);
  if (f.sort === "price_asc") cards.sort((a, b) => a.fromPrice - b.fromPrice);
  if (f.sort === "price_desc") cards.sort((a, b) => b.fromPrice - a.fromPrice);
  // Always show in-stock pieces before sold-out ones
  cards.sort((a, b) => Number(b.inStock) - Number(a.inStock));
  return f.take ? cards.slice(0, f.take) : cards;
}
