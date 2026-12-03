import Link from "next/link";
import { Suspense } from "react";
import { Heart, Search, ShoppingBag, User } from "lucide-react";
import { db } from "@/lib/db";
import { getCustomer } from "@/lib/auth";
import { getCart, getWishlist } from "@/lib/shop";
import { ShopMenu } from "@/components/shop-menu";
import { SplitChars } from "@/components/split-text";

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

  const links = [
    { href: "/shop", label: "Catalog" },
    { href: "/shop?sort=new", label: "New In" },
    { href: "/shop?collection=bridal", label: "Gifts" },
    { href: "/#about", label: "About Us" },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-ivory">
      <header className="header-elevate sticky top-0 z-30 bg-butter" style={{ viewTransitionName: "site-header" }}>
        <div className="mx-auto grid h-16 max-w-[1500px] grid-cols-[1fr_auto_1fr] items-center px-5 md:px-8">
          <div className="flex items-center">
            <div className="md:hidden">
              <Suspense>
                <ShopMenu items={menu} />
              </Suspense>
            </div>
            <nav className="hidden items-center gap-8 text-[13px] text-ink md:flex">
              {links.map((l) => (
                <Link key={l.label} href={l.href} className="nav-link">
                  {l.label}
                </Link>
              ))}
            </nav>
          </div>
          <Link
            href="/"
            className="font-display text-[1.6rem] leading-none tracking-[0.18em] text-ink uppercase transition-[letter-spacing,opacity] duration-500 hover:tracking-[0.24em] hover:opacity-70 sm:text-[2rem]"
            aria-label="Aurum home"
          >
            Aurum
          </Link>
          <nav className="flex items-center justify-end gap-5 text-ink">
            <Link href="/erp" className="nav-link hidden text-[13px] lg:inline">
              ERP Portal
            </Link>
            <Link href="/shop" aria-label="Search" className="icon-hop hidden sm:block">
              <Search size={18} strokeWidth={1.4} aria-hidden />
            </Link>
            <Link href="/wishlist" aria-label={`Wishlist (${wish.length})`} className="icon-hop relative hidden sm:block">
              <Heart size={18} strokeWidth={1.4} aria-hidden />
              {wish.length > 0 && <Count n={wish.length} />}
            </Link>
            <Link href={customer ? "/account" : "/account/login"} aria-label={customer ? "My account" : "Sign in"} className="icon-hop">
              <User size={18} strokeWidth={1.4} aria-hidden />
            </Link>
            <Link href="/cart" aria-label={`Bag (${bagCount})`} className="icon-hop relative">
              <ShoppingBag size={18} strokeWidth={1.4} aria-hidden />
              {bagCount > 0 && <Count n={bagCount} />}
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer id="about" className="bg-olive-deep text-butter/70">
        <div className="mx-auto max-w-[1500px] px-5 pt-16 md:px-8">
          <p className="scroll-chars font-display text-[clamp(3.5rem,14vw,11rem)] leading-none tracking-[0.04em] text-butter/15 uppercase select-none">
            <SplitChars text="Aurum" />
          </p>
          <div className="mt-10 grid gap-8 border-t border-butter/15 py-10 text-sm sm:grid-cols-3">
            <div>
              <p className="eyebrow text-butter">The atelier</p>
              <p className="mt-3 max-w-xs leading-relaxed">Fine jewellery, crafted in-house from first sketch to final polish.</p>
            </div>
            <div className="space-y-2">
              <p className="eyebrow text-butter">Our promise</p>
              <p>100% BIS hallmarked gold</p>
              <p>IGI / GIA certified diamonds</p>
              <p>Transparent price breakup</p>
            </div>
            <div className="space-y-2">
              <p className="eyebrow text-butter">Client services</p>
              <Link href="/account" className="nav-link block w-fit hover:text-butter">Track your order</Link>
              <Link href="/erp/login" className="nav-link block w-fit hover:text-butter">Staff login</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Count({ n }: { n: number }) {
  return (
    <span className="absolute -top-1.5 -right-2 grid size-4 place-items-center rounded-full bg-olive-deep text-[9px] font-semibold text-butter">
      {n}
    </span>
  );
}
