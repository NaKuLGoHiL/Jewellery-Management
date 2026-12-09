"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown, Circle } from "lucide-react";
import { ICONS, activeHref, type NavItem } from "@/components/erp-nav";

const BLURBS: Record<string, string> = {
  Product: "Designs, the product master and today's metal rates.",
  Sales: "Billing, orders, repairs, exchange and everything at the counter.",
  "Purchase & Production": "Buying metal and stones, karigar job work and HO inward.",
  Inventory: "Tagged stock, physical counts, re-order levels and branches.",
  Finance: "Vouchers, ledgers and bank reconciliation.",
  "CRM & Reports": "Customers, campaigns and business reports.",
  Admin: "Settings, users, roles and the audit trail.",
};

/**
 * Desktop module bar. "Overview" items are direct links; every other group is a tab that
 * opens a full-width panel of icon tiles. Opens on hover (with a short grace period) or click,
 * closes on Escape, outside click or navigation.
 */
export function ErpTopNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const type = useSearchParams().get("type");
  const active = activeHref(items, path, type);
  const activeGroup = items.find((i) => i.href === active)?.group;

  const direct = items.filter((i) => i.group === "Overview");
  const groups = [...new Set(items.filter((i) => i.group !== "Overview").map((i) => i.group))];

  const [open, setOpen] = useState<string | null>(null);
  const [seen, setSeen] = useState(path + type);
  if (seen !== path + type) {
    setSeen(path + type);
    setOpen(null);
  }

  const root = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hoverOpen = (g: string) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(g), open ? 0 : 120);
  };
  const hoverClose = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(null), 180);
  };
  const hold = () => clearTimeout(timer.current);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    const onDown = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(null);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const list = open ? items.filter((i) => i.group === open) : [];

  return (
    <div ref={root} className="relative hidden border-t border-[var(--erp-line)] bg-[var(--erp-subtle)] md:block" onMouseLeave={hoverClose} onMouseEnter={hold}>
      <nav aria-label="ERP modules" className="erp-modbar flex h-11 items-stretch gap-1 overflow-x-auto px-3 md:px-6">
        {direct.map((i) => {
          const Icon = ICONS[i.href] ?? Circle;
          const on = i.href === active;
          return (
            <Link
              key={i.href}
              href={i.href}
              aria-current={on ? "page" : undefined}
              onMouseEnter={hoverClose}
              className={`erp-tab ${on ? "is-on" : ""}`}
            >
              <Icon size={15} strokeWidth={1.8} aria-hidden />
              {i.label}
            </Link>
          );
        })}
        {groups.length > 0 && <span aria-hidden className="mx-2 my-3 w-px shrink-0 bg-[var(--erp-line)]" />}
        {groups.map((g) => {
          const isOpen = open === g;
          return (
            <button
              key={g}
              type="button"
              aria-expanded={isOpen}
              aria-controls="erp-mega"
              onClick={() => setOpen(isOpen ? null : g)}
              onMouseEnter={() => hoverOpen(g)}
              className={`erp-tab ${activeGroup === g ? "is-on" : ""} ${isOpen ? "is-open" : ""}`}
            >
              {g}
              <ChevronDown size={14} aria-hidden className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
            </button>
          );
        })}
      </nav>

      {open && (
        <div id="erp-mega" className="erp-mega absolute inset-x-0 top-full z-30 border-y border-[var(--erp-line)] bg-white shadow-[0_18px_40px_-18px_rgb(28_25_23/0.25)]">
          <div className="mx-auto grid max-w-[1440px] gap-6 px-6 py-5 lg:grid-cols-[240px_1fr]">
            <div className="erp-mega-intro hidden rounded-xl p-5 lg:block">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--erp-primary)] uppercase">Module</p>
              <p className="mt-1.5 text-[19px] font-semibold text-ink">{open}</p>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">{BLURBS[open] ?? ""}</p>
              <p className="mt-4 text-[12px] text-stone-500">{list.length} {list.length === 1 ? "screen" : "screens"}</p>
            </div>
            <ul className="grid content-start gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {list.map((i, n) => {
                const Icon = ICONS[i.href] ?? Circle;
                const on = i.href === active;
                return (
                  <li key={i.href} className="erp-tile-in" style={{ animationDelay: `${n * 25}ms` }}>
                    <Link href={i.href} aria-current={on ? "page" : undefined} className={`erp-tile ${on ? "is-on" : ""}`}>
                      <span className="erp-tile-icon">
                        <Icon size={18} strokeWidth={1.7} aria-hidden />
                      </span>
                      <span className="min-w-0 truncate">{i.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
