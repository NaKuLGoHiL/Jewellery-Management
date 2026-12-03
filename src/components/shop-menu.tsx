"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowRight, Search, X } from "lucide-react";

type Item = { href: string; label: string };

/** Full-screen editorial menu drawer, opened by the "= MENU" trigger. */
export function ShopMenu({ items }: { items: Item[] }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const params = useSearchParams();

  // Close whenever the route changes.
  const routeKey = `${path}?${params.toString()}`;
  const [seenKey, setSeenKey] = useState(routeKey);
  if (seenKey !== routeKey) {
    setSeenKey(routeKey);
    setOpen(false);
  }

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-label="Open menu"
        className="flex size-9 items-center text-ink"
      >
        <span aria-hidden className="flex w-6 flex-col gap-[6px]">
          <span className="h-px w-full bg-current" />
          <span className="h-px w-full bg-current" />
          <span className="h-px w-full bg-current" />
        </span>
      </button>

      {open &&
        createPortal(
        <div role="dialog" aria-modal="true" aria-label="Menu" className="animate-fade-in fixed inset-0 z-50 flex flex-col bg-olive text-butter">
          <div className="flex items-center justify-between px-5 py-5 md:px-10">
            <button type="button" onClick={() => setOpen(false)} className="eyebrow flex items-center gap-2">
              <X size={16} aria-hidden /> Close
            </button>
            <span className="font-display text-2xl leading-none tracking-[0.18em] uppercase">Aurum</span>
            <Link href="/erp" className="eyebrow hidden sm:inline">ERP Portal →</Link>
          </div>

          <div className="mx-auto grid w-full max-w-6xl flex-1 gap-10 overflow-y-auto px-5 py-8 md:grid-cols-[1.4fr_1fr] md:px-10">
            <nav className="border-t border-butter/25">
              {items.map((i, n) => (
                <Link
                  key={i.href}
                  href={i.href}
                  className="group flex items-baseline justify-between border-b border-butter/25 py-4 md:py-5"
                >
                  <span className="flex items-baseline gap-5">
                    <span className="eyebrow text-butter/60">{String(n + 1).padStart(2, "0")}</span>
                    <span className="font-display text-3xl tracking-[0.04em] uppercase transition-colors group-hover:text-olive-deep md:text-5xl">
                      {i.label}
                    </span>
                  </span>
                  <ArrowRight size={20} className="transition-transform group-hover:translate-x-1" aria-hidden />
                </Link>
              ))}
            </nav>

            <div className="flex flex-col gap-8">
              <form action="/shop" className="relative">
                <Search size={16} className="pointer-events-none absolute top-1/2 left-0 -translate-y-1/2 text-butter/70" aria-hidden />
                <input
                  name="q"
                  placeholder="Search the collection"
                  aria-label="Search the collection"
                  className="w-full border-0 border-b border-butter/40 bg-transparent py-3 pl-7 text-sm outline-none placeholder:text-butter/60 focus:border-butter focus:shadow-none"
                />
              </form>
              <div className="space-y-3 text-sm text-butter/85">
                <p className="eyebrow text-butter">Client services</p>
                <Link href="/account" className="block hover:text-white">My account &amp; orders</Link>
                <Link href="/wishlist" className="block hover:text-white">Wishlist</Link>
                <Link href="/cart" className="block hover:text-white">Shopping bag</Link>
              </div>
              <p className="max-w-xs text-sm leading-relaxed text-butter/75">
                Hallmarked gold and certified diamonds, designed and finished in our own atelier.
              </p>
            </div>
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}
