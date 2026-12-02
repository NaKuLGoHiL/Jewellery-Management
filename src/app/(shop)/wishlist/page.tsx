import Link from "next/link";
import { catalog } from "@/lib/catalog";
import { getWishlist } from "@/lib/shop";
import { ProductCard } from "@/components/product-card";

export const metadata = { title: "Wishlist" };

export default async function WishlistPage() {
  const ids = await getWishlist();
  const products = ids.length ? await catalog({ ids }) : [];
  // Saved products that are no longer sold online
  const hidden = ids.length - products.length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="font-serif text-4xl font-semibold">Wishlist</h1>
      {products.length === 0 ? (
        <div className="mt-8 text-center">
          <p className="text-muted">Save pieces you love with the ♡ button.</p>
          <Link href="/shop" className="btn-primary mt-4 rounded-full px-6">Browse jewellery</Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-4">
          {products.map((p, i) => <ProductCard key={p.slug} p={p} index={i} />)}
        </div>
      )}
      {hidden > 0 && <p className="mt-6 text-xs text-muted">{hidden} saved item(s) are no longer available.</p>}
    </div>
  );
}
