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

  const initials = user.name.split(" ").map((w) => w[0]).slice(0, 2).join("");

  return (
    <div className="erp flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-rail md:flex">
        <Link href="/erp" className="block border-b border-line px-6 py-6">
          <span className="block font-serif text-2xl leading-none font-medium tracking-[0.28em] text-ink">AURUM</span>
          <span className="eyebrow mt-2 block text-muted">Atelier · ERP</span>
        </Link>
        <div className="flex-1 overflow-y-auto px-3 py-3">
          <Suspense>
            <ErpNav items={items} />
          </Suspense>
        </div>
        <div className="flex items-center gap-3 border-t border-line px-5 py-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-full border border-ink/20 font-serif text-sm text-ink">{initials}</span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[13px] font-medium text-ink">{user.name}</span>
            <span className="eyebrow block truncate text-[10px] text-muted">{user.roleName}</span>
          </span>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-line bg-ivory/95 px-4 backdrop-blur-sm md:px-8">
          <p className="truncate font-serif text-lg tracking-[0.14em] text-ink uppercase">
            Aurum Atelier <span className="text-muted">— ERP</span>
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <Link href="/" className="btn-outline btn-sm">← <span className="hidden sm:inline">Back to storefront</span><span className="sm:hidden">Store</span></Link>
            <form action={staffLogout}>
              <button className="btn btn-sm text-muted hover:text-ink">Sign out</button>
            </form>
          </div>
        </header>
        <details className="border-b border-line bg-rail md:hidden">
          <summary className="eyebrow cursor-pointer list-none px-4 py-3 text-ink">☰ Menu</summary>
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
