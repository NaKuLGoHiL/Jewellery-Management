import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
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

export default async function ErpLayout({ children }: LayoutProps<"/erp">) {
  const user = await requireStaff();
  const items = NAV.filter((n) => user.permissions.has(n.perm)).map(({ href, label, group }) => ({
    href,
    label,
    group,
  }));

  return (
    <div className="erp flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-stone-900 p-4 md:flex">
        <Link href="/erp" className="mb-5 flex items-center gap-3 border-b border-white/10 px-2 pb-5">
          <span className="grid size-9 place-items-center rounded-lg bg-gradient-to-br from-gold-300 to-gold-600 font-serif text-lg font-semibold text-stone-950 shadow-sm">
            A
          </span>
          <span className="leading-tight">
            <span className="block text-[15px] font-semibold tracking-wide text-white">Aurum Jewellers</span>
            <span className="block text-[11px] font-medium tracking-[0.12em] text-stone-500 uppercase">ERP Console</span>
          </span>
        </Link>
        <div className="flex-1 overflow-y-auto">
          <Suspense>
            <ErpNav items={items} />
          </Suspense>
        </div>
        <div className="mt-4 border-t border-white/10 px-3 pt-4 text-sm text-stone-300">
          <p className="font-medium text-white">{user.name}</p>
          <p className="text-xs text-stone-400">{user.roleName}</p>
          <div className="mt-3 flex gap-2">
            <Link href="/" className="btn btn-sm border border-white/15 text-stone-200 hover:bg-white/5">
              Storefront
            </Link>
            <form action={staffLogout}>
              <button className="btn btn-sm border border-white/15 text-stone-200 hover:bg-white/5">Sign out</button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* compact header for small screens */}
        <header className="flex items-center justify-between bg-stone-900 px-4 py-3 md:hidden">
          <span className="font-serif text-xl text-gold-300">Aurum</span>
          <form action={staffLogout}>
            <button className="text-xs text-stone-300">Sign out</button>
          </form>
        </header>
        <details className="border-b border-stone-800 bg-stone-900 md:hidden">
          <summary className="cursor-pointer list-none px-4 py-2 text-sm text-stone-300">☰ Menu</summary>
          <div className="max-h-[70vh] overflow-y-auto px-2 pb-3">
            <Suspense>
              <ErpNav items={items} />
            </Suspense>
          </div>
        </details>
        <main className="mx-auto max-w-7xl p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
