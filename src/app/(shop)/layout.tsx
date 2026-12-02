import Link from "next/link";
import { db } from "@/lib/db";
import { getCustomer } from "@/lib/auth";
import { getCart, getWishlist } from "@/lib/shop";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [categories, customer, cart, wish] = await Promise.all([
    db.category.findMany({ where: { parentId: null }, orderBy: { name: "asc" } }),
    getCustomer(),
    getCart(),
    getWishlist(),
  ]);
  const bagCount = cart.reduce((s, l) => s + l.q, 0);

  return (
    <div className="flex min-h-screen flex-col">
      <div className="scroll-progress" aria-hidden />
      <div className="bg-ink py-1.5 text-center text-[11px] tracking-widest text-gold-100 uppercase">
        BIS hallmarked gold · Certified diamonds · Lifetime exchange
      </div>
      <header className="header-shrink sticky top-0 z-30 border-b border-line/70 bg-ivory/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <Link href="/" className="font-serif text-3xl font-semibold tracking-wide transition-colors hover:text-gold-700">
            Aurum
          </Link>
          <form action="/shop" className="ml-auto hidden flex-1 md:block md:max-w-sm">
            <input name="q" placeholder="Search rings, necklaces, diamonds…" className="input rounded-full transition-shadow focus:shadow-md" />
          </form>
          <nav className="ml-auto flex items-center gap-4 text-sm md:ml-0">
            <Link href="/wishlist" className="hover:text-gold-700">Wishlist{wish.length > 0 && <span key={wish.length} className="animate-pop ml-0.5 inline-block">({wish.length})</span>}</Link>
            <Link href={customer ? "/account" : "/account/login"} className="hover:text-gold-700">
              {customer ? customer.name.split(" ")[0] : "Sign in"}
            </Link>
            <Link href="/cart" className="sheen rounded-full bg-ink px-3.5 py-1.5 text-white transition hover:bg-stone-700">
              Bag {bagCount > 0 && <span key={bagCount} className="animate-pop ml-1 inline-block text-gold-300">{bagCount}</span>}
            </Link>
          </nav>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-5 overflow-x-auto px-4 pb-2 text-xs tracking-widest uppercase">
          <Link href="/shop" className="link-grow shrink-0 pb-0.5 transition-colors hover:text-gold-700">All jewellery</Link>
          {categories.map((c) => (
            <Link key={c.id} href={`/shop?category=${c.slug}`} className="link-grow shrink-0 pb-0.5 transition-colors hover:text-gold-700">{c.name}</Link>
          ))}
          <Link href="/shop?metal=GOLD" className="link-grow shrink-0 pb-0.5 transition-colors hover:text-gold-700">Gold</Link>
          <Link href="/shop?stone=DIAMOND" className="link-grow shrink-0 pb-0.5 transition-colors hover:text-gold-700">Diamond</Link>
        </nav>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mt-16 border-t border-line bg-cream">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-10 text-sm sm:grid-cols-3">
          <div>
            <p className="font-serif text-2xl">Aurum</p>
            <p className="mt-2 text-muted">Fine jewellery, crafted in-house from design to delivery.</p>
          </div>
          <div className="space-y-1 text-muted">
            <p className="font-medium text-ink">Promise</p>
            <p>100% BIS hallmarked gold</p>
            <p>IGI / GIA certified diamonds</p>
            <p>Transparent price breakup</p>
          </div>
          <div className="space-y-1 text-muted">
            <p className="font-medium text-ink">Help</p>
            <Link href="/account" className="block hover:text-ink">Track your order</Link>
            <Link href="/erp/login" className="block hover:text-ink">Staff login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
