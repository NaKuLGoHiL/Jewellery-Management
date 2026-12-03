import Link from "next/link";
import { Suspense } from "react";
import { Heart, ShoppingBag, User } from "lucide-react";
import { db } from "@/lib/db";
import { getCustomer } from "@/lib/auth";
import { getCart, getWishlist } from "@/lib/shop";
import { ShopMenu } from "@/components/shop-menu";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [categories, customer, cart, wish] = await Promise.all([
    db.category.findMany({ where: { parentId: null }, orderBy: { name: "asc" } }),
    getCustomer(),
    getCart(),
    getWishlist(),
  ]);
  const bagCount = cart.reduce((s, l) => s + l.q, 0);
  const menu = [
    { href: "/shop", label: "All jewellery" },
    ...categories.map((c) => ({ href: `/shop?category=${c.slug}`, label: c.name })),
    { href: "/shop?collection=bridal", label: "Bridal" },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-ivory">
      <div className="eyebrow truncate bg-ink px-4 py-2 text-center text-[10px] text-white/80">
        <span className="sm:hidden">Free insured shipping</span>
        <span className="hidden sm:inline">Complimentary insured shipping</span>
        <span className="mx-2 text-gold-300">·</span> Lifetime exchange
        <span className="mx-2 hidden text-gold-300 sm:inline">·</span>
        <span className="hidden sm:inline">BIS hallmarked gold</span>
      </div>
      <header className="sticky top-0 z-30 border-b border-line bg-ivory/95 backdrop-blur-sm">
        <div className="mx-auto grid h-16 max-w-[1400px] grid-cols-[1fr_auto_1fr] items-center px-5 md:px-10">
          <div>
            <Suspense>
              <ShopMenu items={menu} />
            </Suspense>
          </div>
          <Link href="/" className="font-serif text-2xl font-medium tracking-[0.32em] text-ink" aria-label="Aurum home">
            AURUM
          </Link>
          <nav className="flex items-center justify-end gap-4 text-ink md:gap-5">
            <Link href="/erp" className="eyebrow hidden rounded-full border border-ink/25 px-3 py-1.5 transition-colors hover:border-ink lg:inline-block">
              ERP Portal
            </Link>
            <Link href="/wishlist" aria-label={`Wishlist (${wish.length})`} className="relative hover:opacity-70">
              <Heart size={18} strokeWidth={1.5} aria-hidden />
              {wish.length > 0 && <Count n={wish.length} />}
            </Link>
            <Link href={customer ? "/account" : "/account/login"} aria-label={customer ? "My account" : "Sign in"} className="hover:opacity-70">
              <User size={18} strokeWidth={1.5} aria-hidden />
            </Link>
            <Link href="/cart" aria-label={`Bag (${bagCount})`} className="relative hover:opacity-70">
              <ShoppingBag size={18} strokeWidth={1.5} aria-hidden />
              {bagCount > 0 && <Count n={bagCount} />}
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-ink text-white/70">
        <div className="mx-auto max-w-[1400px] px-5 pt-16 md:px-10">
          <p className="font-serif text-[clamp(3rem,12vw,9rem)] leading-none tracking-[0.12em] text-white/10 select-none">AURUM</p>
          <div className="mt-10 grid gap-8 border-t border-white/10 py-10 text-sm sm:grid-cols-3">
            <div>
              <p className="eyebrow text-white">The atelier</p>
              <p className="mt-3 max-w-xs leading-relaxed">Fine jewellery, crafted in-house from first sketch to final polish.</p>
            </div>
            <div className="space-y-2">
              <p className="eyebrow text-white">Our promise</p>
              <p>100% BIS hallmarked gold</p>
              <p>IGI / GIA certified diamonds</p>
              <p>Transparent price breakup</p>
            </div>
            <div className="space-y-2">
              <p className="eyebrow text-white">Client services</p>
              <Link href="/account" className="block hover:text-white">Track your order</Link>
              <Link href="/erp/login" className="block hover:text-white">Staff login</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Count({ n }: { n: number }) {
  return (
    <span className="absolute -top-1.5 -right-2 grid size-4 place-items-center rounded-full bg-ink text-[9px] font-semibold text-white">
      {n}
    </span>
  );
}
