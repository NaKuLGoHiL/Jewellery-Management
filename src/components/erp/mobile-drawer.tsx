"use client";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Menu, X } from "lucide-react";

/** Hamburger + slide-in drawer holding the sidebar on small screens. Closes on navigation. */
export function MobileDrawer({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const qs = useSearchParams().toString();
  const [seen, setSeen] = useState(path + qs);
  if (seen !== path + qs) {
    setSeen(path + qs);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--erp-line)] text-ink md:hidden"
      >
        <Menu size={18} aria-hidden />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-[rgb(30_26_22/0.45)]" />
          <div className="erp-drawer absolute inset-y-0 left-0 flex w-[min(86vw,300px)] flex-col overflow-y-auto bg-[var(--erp-surface)] shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="absolute top-5 right-4 z-10 grid size-9 place-items-center rounded-xl text-muted hover:bg-stone-100"
            >
              <X size={18} aria-hidden />
            </button>
            {children}
          </div>
        </div>
      )}
    </>
  );
}
