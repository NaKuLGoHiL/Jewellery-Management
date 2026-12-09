"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { LogOut, Store } from "lucide-react";

/** Avatar button in the ERP header with the signed-in user, storefront link and sign out. */
export function UserMenu({ name, role, logout }: { name: string; role: string; logout: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const [seen, setSeen] = useState(path);
  if (seen !== path) {
    setSeen(path);
    setOpen(false);
  }
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account: ${name}`}
        className="grid size-9 place-items-center rounded-full bg-[var(--erp-ink)] text-[12.5px] font-semibold tracking-wide text-[#e9d3a3] ring-2 ring-transparent ring-offset-2 transition hover:ring-[var(--erp-primary)]"
      >
        {initials}
      </button>
      {open && (
        <div role="menu" className="erp-mega absolute right-0 top-[calc(100%+8px)] z-40 w-56 overflow-hidden rounded-xl border border-[var(--erp-line)] bg-white shadow-[0_18px_40px_-18px_rgb(28_25_23/0.3)]">
          <div className="border-b border-[var(--erp-line)] px-4 py-3">
            <p className="truncate text-[13.5px] font-semibold text-ink">{name}</p>
            <p className="truncate text-[12px] text-muted">{role}</p>
          </div>
          <div className="p-1.5 text-[13.5px]">
            <Link href="/" role="menuitem" className="flex items-center gap-2 rounded-md px-2.5 py-2 text-stone-700 hover:bg-stone-100 hover:text-ink">
              <Store size={15} aria-hidden /> Storefront
            </Link>
            <form action={logout}>
              <button role="menuitem" className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-stone-700 hover:bg-red-50 hover:text-red-700">
                <LogOut size={15} aria-hidden /> Sign out
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
