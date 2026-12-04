import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/lib/db";
import { getCustomer } from "@/lib/auth";
import { getCart, getWishlist } from "@/lib/shop";
import { ShopMenu } from "@/components/shop-menu";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [categories, collections, customer, cart, wish] = await Promise.all([
    db.category.findMany({ where: { parentId: null }, orderBy: { name: "asc" } }),
    db.collection.findMany({ orderBy: { name: "asc" } }),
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
    { href: "/shop", label: "Shop" },
    { href: "/#collections", label: "Collections" },
    { href: "/shop?collection=bridal", label: "Bridal" },
    { href: "/#studio", label: "About" },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-ivory">
      <header
        className="header-elevate sticky top-0 z-30 bg-ivory/85 backdrop-blur-md"
        style={{ viewTransitionName: "site-header" }}
      >
        <div className="mx-auto grid h-16 max-w-[1500px] grid-cols-[1fr_auto_1fr] items-center px-5 md:px-8">
          <div className="flex items-center">
            <div className="md:hidden">
              <Suspense>
                <ShopMenu items={menu} />
              </Suspense>
            </div>
            <nav className="hidden items-center gap-9 text-[11px] font-medium tracking-[0.14em] text-ink uppercase md:flex">
              {links.map((l) => (
                <Link key={l.label} href={l.href} className="nav-link">
                  {l.label}
                </Link>
              ))}
            </nav>
          </div>

          <Link href="/" aria-label="Aurum home" className="group flex flex-col items-center leading-none text-ink">
            <span className="font-display text-[1.9rem] italic transition-opacity duration-500 group-hover:opacity-70">Aurum</span>
            <span className="mt-0.5 text-[7px] font-semibold tracking-[0.32em] uppercase">Fine jewellery</span>
          </Link>

          <nav className="flex items-center justify-end gap-6 text-[11px] font-medium tracking-[0.14em] text-ink uppercase">
            <Link href="/erp" className="nav-link hidden lg:inline">
              ERP
            </Link>
            <Link href="/wishlist" className="nav-link hidden sm:inline">
              Wishlist ({wish.length})
            </Link>
            <Link href={customer ? "/account" : "/account/login"} className="nav-link hidden sm:inline">
              {customer ? "Account" : "Log in"}
            </Link>
            <Link href="/cart" className="nav-link">
              Cart ({bagCount})
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="relative overflow-hidden bg-olive-deep text-butter/60">
        <div className="relative mx-auto grid max-w-[1500px] gap-10 px-5 pt-16 pb-10 text-[13px] md:grid-cols-[1.4fr_1fr_1fr_1fr_1.6fr] md:px-8">
          <div className="leading-none text-butter">
            <p className="font-display text-3xl italic">Aurum</p>
            <p className="mt-1 text-[7px] font-semibold tracking-[0.32em] uppercase">Fine jewellery</p>
          </div>
          <FooterCol
            title="Shop"
            links={[
              { href: "/shop", label: "All jewellery" },
              ...categories.slice(0, 5).map((c) => ({ href: `/shop?category=${c.slug}`, label: c.name })),
            ]}
          />
          <FooterCol
            title="Explore"
            links={[
              ...collections.map((c) => ({ href: `/shop?collection=${c.slug}`, label: c.name })),
              { href: "/#studio", label: "Our atelier" },
            ]}
          />
          <FooterCol
            title="Help"
            links={[
              { href: "/account", label: "Track your order" },
              { href: "/cart", label: "Your cart" },
              { href: "/wishlist", label: "Wishlist" },
              { href: "/erp/login", label: "Staff login" },
            ]}
          />
          <div>
            <p className="text-butter/80">Every piece BIS hallmarked, every diamond certified, every price broken down.</p>
            <p className="mt-4 text-butter/45">Boutiques in Bandra, Mumbai and Pune · open daily, 11am – 9pm.</p>
          </div>
        </div>
        <p
          aria-hidden
          className="pointer-events-none -mb-[0.32em] text-center font-display text-[clamp(6rem,26vw,24rem)] leading-none text-butter/[0.06] italic select-none"
        >
          Aurum
        </p>
      </footer>
    </div>
  );
}

function FooterCol({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <p className="text-[11px] font-semibold tracking-[0.14em] text-butter uppercase">{title}</p>
      <ul className="mt-4 space-y-2">
        {links.map((l) => (
          <li key={l.href + l.label}>
            <Link href={l.href} className="nav-link transition-colors hover:text-butter">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
