import Link from "next/link";
import { Suspense } from "react";
import { Bell, LogOut, Plus, Search, Store } from "lucide-react";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { money } from "@/lib/format";
import { currentRates } from "@/lib/pricing";
import { ErpHotkeys } from "@/components/erp/hotkeys";
import { MobileDrawer } from "@/components/erp/mobile-drawer";
import type { PermissionKey } from "@/lib/permissions";
import { ErpNav, type NavItem } from "@/components/erp-nav";
import { ErpTopNav } from "@/components/erp/top-nav";
import { UserMenu } from "@/components/erp/user-menu";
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

export default async function ErpLayout({ children }: LayoutProps<"/erp">) {
  const user = await requireStaff();
  const items = NAV.filter((n) => user.permissions.has(n.perm)).map(({ href, label, group }) => ({
    href,
    label,
    group,
  }));
  const canApprove = user.permissions.has("approvals.decide");
  const canBill = user.permissions.has("vouchers.create");
  const [rates, pendingApprovals] = await Promise.all([
    currentRates(),
    canApprove ? db.approvalRequest.count({ where: { status: "PENDING" } }) : Promise.resolve(0),
  ]);
  const gold22 = rates.get("GOLD|22K");

  const sidebar = (
    <>
      <Link href="/erp" className="flex h-14 shrink-0 items-center gap-2 border-b border-[var(--erp-line)] px-5 text-[16px] font-semibold text-ink">
        <span aria-hidden className="grid size-7 place-items-center rounded-md bg-[var(--erp-ink)] text-[13px] font-bold text-white">A</span>
        Aurum ERP
      </Link>
      <div className="flex-1 overflow-y-auto px-3 py-3">
        <Suspense>
          <ErpNav items={items} />
        </Suspense>
      </div>
      <div className="border-t border-[var(--erp-line)] px-3 py-3 text-[13px]">
        <p className="truncate px-2 font-medium text-ink">{user.name}</p>
        <p className="truncate px-2 text-[12px] text-muted">{user.roleName}</p>
        <div className="mt-2 flex gap-1">
          <Link href="/" className="flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-stone-600 hover:bg-stone-100 hover:text-ink">
            <Store size={15} aria-hidden /> Storefront
          </Link>
          <form action={staffLogout} className="flex-1">
            <button className="flex w-full items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-stone-600 hover:bg-red-50 hover:text-red-700">
              <LogOut size={15} aria-hidden /> Sign out
            </button>
          </form>
        </div>
      </div>
    </>
  );

  return (
    <div className="erp flex min-h-screen flex-col">
      <ErpHotkeys canBill={canBill} />
      <header className="sticky top-0 z-20 bg-white shadow-[0_1px_0_var(--erp-line)]">
        <div className="flex h-14 items-center gap-2 px-3 md:gap-4 md:px-6">
          <Suspense>
            <MobileDrawer>{sidebar}</MobileDrawer>
          </Suspense>
          <Link href="/erp" className="hidden shrink-0 items-center gap-2 text-[16px] font-semibold text-ink md:flex">
            <span aria-hidden className="grid size-7 place-items-center rounded-md bg-[var(--erp-ink)] text-[13px] font-bold text-[#e9d3a3]">A</span>
            Aurum <span className="font-normal text-muted">ERP</span>
          </Link>
          <form action="/erp/search" role="search" className="relative min-w-0 flex-1 md:mx-auto md:max-w-md">
            <Search size={15} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-stone-400" aria-hidden />
            <input
              name="q"
              id="erp-search"
              placeholder="Search tag, voucher, customer or mobile  ( / )"
              aria-label="Search tags, vouchers, customers or mobile numbers"
              className="input w-full pl-8"
            />
          </form>
          <div className="flex shrink-0 items-center gap-2">
            {gold22 && (
              <Link
                href="/erp/metal-rates"
                className="hidden h-9 items-center rounded-md border border-[var(--erp-line)] px-2.5 text-[13px] text-stone-600 hover:text-ink lg:inline-flex"
                title="Today's 22K gold rate"
              >
                22K <span className="ml-1.5 font-semibold text-ink">{money(gold22)}/g</span>
              </Link>
            )}
            {canApprove && (
              <Link
                href="/erp/approvals"
                aria-label={`Approvals (${pendingApprovals} pending)`}
                className="relative grid size-9 place-items-center rounded-md border border-[var(--erp-line)] text-stone-600 hover:text-ink"
              >
                <Bell size={16} aria-hidden />
                {pendingApprovals > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 grid min-w-[18px] place-items-center rounded-full bg-red-600 px-1 text-[11px] font-semibold text-white">
                    {pendingApprovals}
                  </span>
                )}
              </Link>
            )}
            {canBill && (
              <Link href="/erp/vouchers/new?type=SALE" className="btn-primary hidden sm:inline-flex" title="New sale bill (F2)">
                <Plus size={15} aria-hidden /> New sale <kbd className="ml-1 rounded bg-white/20 px-1 text-[11px] font-medium">F2</kbd>
              </Link>
            )}
            <span className="hidden md:block">
              <UserMenu name={user.name} role={user.roleName} logout={staffLogout} />
            </span>
          </div>
        </div>
        <Suspense>
          <ErpTopNav items={items} />
        </Suspense>
      </header>

      <div className="flex min-w-0 flex-1 flex-col">
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
