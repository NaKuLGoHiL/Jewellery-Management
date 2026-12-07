import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight, Bell, LogOut, Search, Store } from "lucide-react";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { money } from "@/lib/format";
import { currentRates } from "@/lib/pricing";
import { LiveClock } from "@/components/erp/live-clock";
import { MobileDrawer } from "@/components/erp/mobile-drawer";
import type { PermissionKey } from "@/lib/permissions";
import { ErpNav, type NavItem } from "@/components/erp-nav";
import { staffLogout } from "../auth-actions";

const NAV: (NavItem & { perm: PermissionKey })[] = [
  { href: "/erp", label: "Dashboard", group: "Overview", perm: "dashboard.view" },
  { href: "/erp/daily", label: "Daily Entry", group: "Overview", perm: "vouchers.create" },
  { href: "/erp/approvals", label: "Approvals", group: "Overview", perm: "approvals.decide" },
  // M1–M2
  { href: "/erp/designs", label: "Product Development", group: "Product", perm: "designs.view" },
  { href: "/erp/products", label: "Product Master & SKU", group: "Product", perm: "products.view" },
  { href: "/erp/metal-rates", label: "Daily Bhav (Rates)", group: "Product", perm: "products.view" },
  // M9–M14
  { href: "/erp/vouchers/new?type=SALE", label: "Sale Bill", group: "Sales", perm: "vouchers.create" },
  { href: "/erp/sales-orders", label: "Sales Orders", group: "Sales", perm: "salesorders.manage" },
  { href: "/erp/orders", label: "Online Orders", group: "Sales", perm: "orders.view" },
  { href: "/erp/inventory", label: "Store Operations", group: "Sales", perm: "inventory.view" },
  { href: "/erp/repairs", label: "Repairs", group: "Sales", perm: "repairs.manage" },
  { href: "/erp/exchange", label: "Lifetime Exchange", group: "Sales", perm: "exchange.manage" },
  { href: "/erp/refunds", label: "Refunds", group: "Sales", perm: "refunds.request" },
  { href: "/erp/consignment", label: "Consignment", group: "Sales", perm: "consignment.manage" },
  // M3–M7
  { href: "/erp/vouchers/new?type=PURCHASE", label: "Purchase Punch-in", group: "Purchase & Production", perm: "vouchers.create" },
  { href: "/erp/purchase-orders", label: "Procurement", group: "Purchase & Production", perm: "procurement.manage" },
  { href: "/erp/raw-materials", label: "Raw Material", group: "Purchase & Production", perm: "inventory.view" },
  { href: "/erp/production", label: "Production Planning", group: "Purchase & Production", perm: "production.manage" },
  { href: "/erp/job-cards", label: "Vendor Job Work", group: "Purchase & Production", perm: "production.manage" },
  { href: "/erp/inward", label: "HO Inward", group: "Purchase & Production", perm: "inward.manage" },
  // M8
  { href: "/erp/tag-stock", label: "Tag Stock", group: "Inventory", perm: "inventory.view" },
  { href: "/erp/tag-query", label: "Tag Query / Modify", group: "Inventory", perm: "inventory.view" },
  { href: "/erp/stock-audit", label: "Physical Stock", group: "Inventory", perm: "inventory.view" },
  { href: "/erp/reorder", label: "Re-order Level", group: "Inventory", perm: "inventory.view" },
  { href: "/erp/locations", label: "Sites & Branches", group: "Inventory", perm: "inventory.view" },
  // M15
  { href: "/erp/vouchers", label: "Vouchers", group: "Finance", perm: "accounts.view" },
  { href: "/erp/accounts", label: "Accounts / Ledgers", group: "Finance", perm: "accounts.view" },
  { href: "/erp/account-groups", label: "Account Groups", group: "Finance", perm: "accounts.view" },
  { href: "/erp/bank-reconciliation", label: "Bank Reconciliation", group: "Finance", perm: "finance.reports" },
  // M16–M18
  { href: "/erp/crm", label: "CRM & Marketing", group: "CRM & Reports", perm: "crm.manage" },
  { href: "/erp/reports", label: "Reports", group: "CRM & Reports", perm: "reports.view" },
  // M19
  { href: "/erp/settings", label: "Settings", group: "Admin", perm: "settings.manage" },
  { href: "/erp/users", label: "Users", group: "Admin", perm: "users.manage" },
  { href: "/erp/roles", label: "Roles & Permissions", group: "Admin", perm: "roles.manage" },
  { href: "/erp/audit", label: "Audit Log", group: "Admin", perm: "audit.view" },
];

const QUICK_LINKS = [
  { href: "/erp/tag-query", label: "Tag Query", perm: "inventory.view" },
  { href: "/erp/reports", label: "Reports", perm: "reports.view" },
  { href: "/erp/metal-rates", label: "Daily Bhav", perm: "products.view" },
] as const;

const IST = "Asia/Kolkata";

export default async function ErpLayout({ children }: LayoutProps<"/erp">) {
  const user = await requireStaff();
  const items = NAV.filter((n) => user.permissions.has(n.perm)).map(({ href, label, group }) => ({
    href,
    label,
    group,
  }));
  const canApprove = user.permissions.has("approvals.decide");
  const [rates, pendingApprovals] = await Promise.all([
    currentRates(),
    canApprove ? db.approvalRequest.count({ where: { status: "PENDING" } }) : Promise.resolve(0),
  ]);
  const gold22 = rates.get("GOLD|22K");

  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hourCycle: "h23", timeZone: IST }).format(now));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: IST }).format(now);
  const longDate = `${part({ weekday: "long" })}, ${part({ day: "numeric" })} ${part({ month: "short" })} ${part({ year: "numeric" })}`;
  const clock = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: IST });

  const firstName = user.name.split(" ")[0];
  const initials = user.name.split(" ").map((w) => w[0]).slice(0, 2).join("");
  const canBill = user.permissions.has("vouchers.create");
  const quickLinks = QUICK_LINKS.filter((q) => user.permissions.has(q.perm));

  const sidebar = (
    <>
      <Link href="/erp" className="flex h-[72px] shrink-0 items-center gap-3 border-b border-[var(--erp-line)] px-6">
        <span aria-hidden className="relative flex h-7 w-11">
          <span className="absolute left-0 size-7 rounded-full bg-[var(--erp-champagne)]" />
          <span className="absolute left-3.5 size-7 rounded-full bg-[var(--erp-accent)]/90 ring-2 ring-[var(--erp-surface)]" />
        </span>
        <span className="text-[20px] font-semibold text-ink"><span className="erp-display text-[24px] italic">Aurum</span> ERP</span>
      </Link>

      <div className="px-5 pt-7 pb-5 text-center">
        <span className="mx-auto grid size-24 place-items-center rounded-2xl bg-[image:var(--erp-hero)] text-[30px] font-bold text-[var(--erp-champagne)] ring-1 ring-[var(--erp-champagne)]/60 shadow-[0_14px_30px_-14px_rgb(30_26_22/0.55)]">
          {initials}
        </span>
        <p className="mt-4 text-[18px] leading-tight font-bold text-ink">{user.name}</p>
        <p className="mt-0.5 text-[14px] text-muted">{user.roleName}</p>
      </div>

      {canBill && (
        <div className="mx-5 mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-[var(--erp-line)] p-1.5 shadow-[var(--erp-shadow)]">
          <Link
            href="/erp/vouchers/new?type=SALE"
            className="flex flex-col items-center gap-1 rounded-xl bg-[var(--erp-accent)] py-3 text-[11px] font-semibold tracking-[0.06em] text-[var(--erp-surface)] uppercase transition hover:brightness-110"
          >
            <ArrowRight size={18} aria-hidden />
            Sale bill
          </Link>
          <Link
            href="/erp/vouchers/new?type=PURCHASE"
            className="flex flex-col items-center gap-1 rounded-xl py-3 text-[11px] font-semibold tracking-[0.06em] text-stone-600 uppercase transition hover:bg-stone-50"
          >
            <span className="grid size-6 place-items-center rounded-md bg-[var(--erp-danger)] text-[var(--erp-surface)]">
              <ArrowLeft size={14} aria-hidden />
            </span>
            Purchase
          </Link>
        </div>
      )}

      <div className="flex-1 px-4 pb-4">
        <Suspense>
          <ErpNav items={items} />
        </Suspense>
      </div>

      {quickLinks.length > 0 && (
        <div className="px-6 pb-3">
          <p className="text-[15px] font-bold text-ink">Quick links</p>
          <ul className="mt-2 space-y-1">
            {quickLinks.map((q) => (
              <li key={q.href}>
                <Link href={q.href} className="text-[14px] text-stone-600 hover:text-[var(--erp-primary-strong)]">
                  {q.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="space-y-1 border-t border-[var(--erp-line)] px-4 py-4">
        <Link href="/" className="flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] text-stone-600 hover:bg-stone-50 hover:text-ink">
          <Store size={18} strokeWidth={1.7} aria-hidden /> Storefront
        </Link>
        <form action={staffLogout}>
          <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[14px] text-stone-600 hover:bg-red-50 hover:text-red-600">
            <LogOut size={18} strokeWidth={1.7} aria-hidden /> Sign out
          </button>
        </form>
      </div>
    </>
  );

  return (
    <div className="erp min-h-screen md:p-4 lg:p-5">
      <div className="flex min-h-screen bg-[var(--erp-surface)] md:min-h-[calc(100vh-2rem)] md:overflow-clip md:rounded-[28px] md:shadow-[0_30px_80px_-40px_rgb(60_45_20/0.18)] lg:min-h-[calc(100vh-2.5rem)]">
        <aside className="sticky top-0 hidden max-h-screen w-[280px] shrink-0 flex-col overflow-y-auto border-r border-[var(--erp-line)] bg-[var(--erp-surface)] md:flex md:top-4 md:max-h-[calc(100vh-2rem)] lg:top-5 lg:max-h-[calc(100vh-2.5rem)]">
          {sidebar}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-[72px] items-center gap-3 border-b border-[var(--erp-line)] bg-[var(--erp-surface)] px-4 md:px-8">
            <Suspense>
              <MobileDrawer>{sidebar}</MobileDrawer>
            </Suspense>
            <p className="erp-display truncate text-[20px] text-ink md:text-[23px]">
              {greeting} {firstName}!
            </p>
            <p className="hidden text-[15px] text-stone-500 lg:block">
              <LiveClock initial={clock} />
            </p>
            <p className="hidden text-[15px] text-stone-500 xl:block">{longDate}</p>

            <div className="ml-auto flex shrink-0 items-center gap-2">
              <form action="/erp/search" role="search" className="relative hidden sm:block">
                <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone-400" aria-hidden />
                <input
                  name="q"
                  placeholder="Tag, voucher or customer"
                  aria-label="Search tags, vouchers or customers"
                  className="input w-56 pl-9 lg:w-64"
                />
              </form>
              {gold22 && (
                <Link
                  href="/erp/metal-rates"
                  className="hidden h-10 items-center gap-1.5 rounded-xl bg-[var(--erp-primary-soft)] px-3 text-[13px] font-semibold text-[var(--erp-primary-strong)] md:inline-flex"
                  title="Today's 22K gold rate"
                >
                  <span className="size-2 rounded-full bg-[var(--erp-primary)]" aria-hidden />
                  22K {money(gold22)}/g
                </Link>
              )}
              {canApprove && (
                <Link
                  href="/erp/approvals"
                  aria-label={`Approvals (${pendingApprovals} pending)`}
                  className="relative grid size-10 place-items-center rounded-xl border border-[var(--erp-line)] text-stone-600 hover:text-ink"
                >
                  <Bell size={18} aria-hidden />
                  {pendingApprovals > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 grid min-w-5 place-items-center rounded-full bg-[var(--erp-danger)] px-1 text-[11px] font-semibold text-[var(--erp-surface)]">
                      {pendingApprovals}
                    </span>
                  )}
                </Link>
              )}
            </div>
          </header>
          <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 md:p-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
