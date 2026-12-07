"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  LayoutDashboard, CalendarCheck, BellRing, PenTool, Package, TrendingUp, Receipt, ClipboardList, Globe,
  Store, Wrench, Repeat, Undo2, Handshake, ShoppingCart, Truck, Boxes, Factory, Hammer, PackageCheck,
  Tags, ScanSearch, ClipboardCheck, AlertTriangle, MapPin, FileText, BookOpen, FolderTree, Landmark,
  Users, BarChart3, Settings, UserCog, Shield, History, Circle, type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; group: string };

const ICONS: Record<string, LucideIcon> = {
  "/erp": LayoutDashboard, "/erp/daily": CalendarCheck, "/erp/approvals": BellRing, "/erp/designs": PenTool,
  "/erp/products": Package, "/erp/metal-rates": TrendingUp, "/erp/vouchers/new?type=SALE": Receipt,
  "/erp/sales-orders": ClipboardList, "/erp/orders": Globe, "/erp/inventory": Store, "/erp/repairs": Wrench,
  "/erp/exchange": Repeat, "/erp/refunds": Undo2, "/erp/consignment": Handshake,
  "/erp/vouchers/new?type=PURCHASE": ShoppingCart, "/erp/purchase-orders": Truck, "/erp/raw-materials": Boxes,
  "/erp/production": Factory, "/erp/job-cards": Hammer, "/erp/inward": PackageCheck, "/erp/tag-stock": Tags,
  "/erp/tag-query": ScanSearch, "/erp/stock-audit": ClipboardCheck, "/erp/reorder": AlertTriangle,
  "/erp/locations": MapPin, "/erp/vouchers": FileText, "/erp/accounts": BookOpen, "/erp/account-groups": FolderTree,
  "/erp/bank-reconciliation": Landmark, "/erp/crm": Users, "/erp/reports": BarChart3, "/erp/settings": Settings,
  "/erp/users": UserCog, "/erp/roles": Shield, "/erp/audit": History,
};

/** Picks the single best-matching item so /erp/vouchers/new?type=SALE lights "Sale Bill", not "Vouchers". */
function activeHref(items: NavItem[], path: string, type: string | null) {
  let best: string | null = null;
  let score = -1;
  for (const i of items) {
    const [p, q] = i.href.split("?");
    const qType = q ? new URLSearchParams(q).get("type") : null;
    let s = -1;
    if (qType) {
      if (path === p && type === qType) s = 1000;
    } else if (p === "/erp") {
      if (path === "/erp") s = 1;
    } else if (path === p || path.startsWith(p + "/")) s = p.length;
    if (s > score) { score = s; best = i.href; }
  }
  return score >= 0 ? best : null;
}

export function ErpNav({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const path = usePathname();
  const type = useSearchParams().get("type");
  const active = activeHref(items, path, type);
  const groups = [...new Set(items.map((i) => i.group))];

  return (
    <nav aria-label="ERP" className="space-y-1">
      {groups.map((g) => {
        const list = items.filter((i) => i.group === g);
        const open = list.some((i) => i.href === active) || g === "Overview";
        return (
          <details key={g} open={open || undefined} className="group/g">
            <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg px-3 pt-4 pb-1.5 text-[12px] font-semibold tracking-[0.12em] text-stone-400 uppercase hover:text-ink">
              {g}
              <span aria-hidden className="text-[14px] transition-transform group-open/g:rotate-90">›</span>
            </summary>
            <ul className="space-y-0.5">
              {list.map((i) => {
                const Icon = ICONS[i.href] ?? Circle;
                const on = i.href === active;
                return (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      onClick={onNavigate}
                      aria-current={on ? "page" : undefined}
                      className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-colors ${
                        on
                          ? "bg-[var(--erp-primary-soft)] font-semibold text-[var(--erp-primary-strong)] before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-[var(--erp-champagne)]"
                          : "text-stone-700 hover:bg-stone-50 hover:text-ink"
                      }`}
                    >
                      <Icon size={19} strokeWidth={1.6} className={on ? "text-[var(--erp-primary-strong)]" : "text-stone-500"} aria-hidden />
                      {i.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}
    </nav>
  );
}
