/**
 * Points every product's images at real photography (see src/lib/photos.ts).
 * Safe to re-run; touches only ProductImage rows.
 *   npx tsx prisma/apply-photos.ts
 */
import { PrismaClient } from "@prisma/client";
import { PRODUCT_PHOTOS, photo } from "../src/lib/photos";

const db = new PrismaClient();

async function main() {
  const products = await db.product.findMany({ select: { id: true, name: true } });
  let updated = 0;
  for (const p of products) {
    const ids = PRODUCT_PHOTOS[p.name];
    if (!ids) continue;
    await db.$transaction([
      db.productImage.deleteMany({ where: { productId: p.id } }),
      db.productImage.createMany({
        data: ids.map((id, i) => ({
          productId: p.id,
          url: photo(id, 1200, 1200),
          alt: [p.name, `${p.name} close-up`, `${p.name} styled`][i],
          sortOrder: i,
        })),
      }),
    ]);
    updated++;
  }
  console.log(`Updated photos for ${updated} of ${products.length} products.`);
}

main().finally(() => db.$disconnect());
