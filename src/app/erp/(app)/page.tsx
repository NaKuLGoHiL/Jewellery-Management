import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import type { PermissionKey } from "@/lib/permissions";
import { db } from "@/lib/db";
import { can, requireStaff } from "@/lib/auth";
import { date, money } from "@/lib/format";
import { currentRates } from "@/lib/pricing";
import { balances } from "@/lib/erp";
import { reorderShortfalls } from "@/lib/stock-alerts";

export const metadata = { title: "Dashboard" };

// Where to send users whose role has no dashboard (e.g. store staff, designers)
const LANDING: [PermissionKey, string][] = [
  ["inventory.sell", "/erp/inventory"],
  ["designs.view", "/erp/designs"],
  ["orders.view", "/erp/orders"],
  ["inventory.view", "/erp/inventory"],
  ["products.view", "/erp/products"],
  ["users.manage", "/erp/users"],
];

const DAY_MS = 86400_000;
const istDay = (d: Date) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const rupees = (v: number) => money(v).split(".")[0];

export default async function Dashboard() {
  const me = await requireStaff();
  if (!can(me, "dashboard.view")) {
    const target = LANDING.find(([perm]) => can(me, perm));
    redirect(target ? target[1] : "/erp/forbidden");
  }

  return (
    <div className="space-y-5">
      <h1 className="text-[20px] font-semibold text-ink">Dashboard</h1>
      <Suspense fallback={<KpiSkeleton />}>
        <Kpis />
      </Suspense>
      <Suspense fallback={<div className="skeleton h-64 rounded-xl" />}>
        <NeedsAction canApprove={can(me, "approvals.decide")} />
      </Suspense>
      <Suspense fallback={<div className="skeleton h-48 rounded-xl" />}>
        <RatesAndSales />
      </Suspense>
    </div>
  );
}

function KpiSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-[86px] rounded-xl" />)}
    </div>
  );
}

function Kpi({ label, value, hint, href }: { label: string; value: string; hint?: string; href: string }) {
  return (
    <Link href={href} className="card block px-4 py-3 hover:border-stone-300">
      <p className="text-[12.5px] text-muted">{label}</p>
      <p className="mt-1 text-[22px] leading-tight font-semibold text-ink">{value}</p>
      {hint && <p className="mt-0.5 text-[12px] text-muted">{hint}</p>}
    </Link>
  );
}

async function Kpis() {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const [saleToday, onlineToday, accounts] = await Promise.all([
    db.voucher.aggregate({ where: { type: "SALE", status: "POSTED", date: { gte: startOfDay } }, _sum: { total: true }, _count: true }),
    db.order.aggregate({ where: { createdAt: { gte: startOfDay }, paymentStatus: "PAID" }, _sum: { total: true }, _count: true }),
    db.account.findMany({ where: { kind: { in: ["CUSTOMER", "SUPPLIER", "KARIGAR", "CASH", "BANK"] } }, select: { id: true, kind: true } }),
  ]);
  const bal = await balances(accounts.map((a) => a.id));
  const sum = (kinds: string[], sign: 1 | -1) =>
    accounts.filter((a) => kinds.includes(a.kind ?? "")).reduce((s, a) => s + Math.max(0, sign * (bal.get(a.id)?.amount ?? 0)), 0);
  const today = Number(saleToday._sum.total ?? 0) + Number(onlineToday._sum.total ?? 0);
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Kpi label="Today's sales" value={rupees(today)} hint={`${saleToday._count} store bills · ${onlineToday._count} online`} href="/erp/vouchers?type=SALE" />
      <Kpi label="Receivable" value={rupees(sum(["CUSTOMER"], 1))} hint="Customers owe us" href="/erp/reports/outstanding-receivable" />
      <Kpi label="Payable" value={rupees(sum(["SUPPLIER", "KARIGAR"], -1))} hint="We owe suppliers & karigars" href="/erp/reports/outstanding-payable" />
      <Kpi label="Cash & bank" value={rupees(sum(["CASH", "BANK"], 1))} hint="Balance in hand" href="/erp/reports/trial-balance" />
    </div>
  );
}

type Row = { key: string; href: string; cells: React.ReactNode[] };

function ActionList({ title, href, head, rows, empty }: { title: string; href: string; head: string[]; rows: Row[]; empty: string }) {
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--erp-line)] px-4 py-2.5">
        <h2 className="text-[14px] font-semibold text-ink">
          {title} <span className="ml-1 font-normal text-muted">{rows.length}</span>
        </h2>
        <Link href={href} className="text-[12.5px] text-[var(--erp-primary-strong)] hover:underline">Open</Link>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-4 text-[13px] text-muted">{empty}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr>{head.map((h, i) => <th key={h} className={i === head.length - 1 ? "text-right" : ""}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.slice(0, 6).map((r) => (
                <tr key={r.key}>
                  {r.cells.map((c, i) => (
                    <td key={i} className={i === r.cells.length - 1 ? "text-right" : ""}>
                      {i === 0 ? <Link href={r.href}>{c}</Link> : c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

async function NeedsAction({ canApprove }: { canApprove: boolean }) {
  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  const in7 = new Date(endOfToday.getTime() + 7 * DAY_MS);
  const [approvals, orders, repairs, jobs, low] = await Promise.all([
    canApprove ? db.approvalRequest.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, take: 6 }) : Promise.resolve([]),
    db.salesOrder.findMany({
      where: { deliveryDate: { lte: in7 }, status: { notIn: ["DELIVERED", "CANCELLED"] } },
      select: { id: true, orderNo: true, deliveryDate: true, account: { select: { name: true } } },
      orderBy: { deliveryDate: "asc" },
      take: 6,
    }),
    db.repair.findMany({
      where: { promisedDate: { lte: endOfToday }, status: { notIn: ["DELIVERED", "CANCELLED"] } },
      select: { id: true, repairNo: true, promisedDate: true, itemName: true, account: { select: { name: true } } },
      orderBy: { promisedDate: "asc" },
      take: 6,
    }),
    db.jobCard.findMany({
      where: { dueDate: { lt: now }, status: { notIn: ["COMPLETED", "CANCELLED"] } },
      select: { id: true, jobNo: true, dueDate: true, karigar: { select: { name: true } } },
      orderBy: { dueDate: "asc" },
      take: 6,
    }),
    reorderShortfalls(),
  ]);
  const late = (d: Date | null) => (d && d < now ? <span className="text-red-700">{date(d)}</span> : d ? date(d) : "—");
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {canApprove && (
        <ActionList
          title="Pending approvals"
          href="/erp/approvals"
          head={["Request", "Raised"]}
          empty="Nothing waiting for approval."
          rows={approvals.map((a) => ({ key: a.id, href: "/erp/approvals", cells: [a.summary, date(a.createdAt)] }))}
        />
      )}
      <ActionList
        title="Orders due in 7 days"
        href="/erp/sales-orders"
        head={["Order", "Customer", "Delivery"]}
        empty="No orders due this week."
        rows={orders.map((o) => ({ key: o.id, href: `/erp/sales-orders/${o.id}`, cells: [o.orderNo, o.account.name, late(o.deliveryDate)] }))}
      />
      <ActionList
        title="Repairs due today or overdue"
        href="/erp/repairs"
        head={["Repair", "Customer · item", "Promised"]}
        empty="No repairs due."
        rows={repairs.map((r) => ({ key: r.id, href: `/erp/repairs/${r.id}`, cells: [r.repairNo, `${r.account.name} · ${r.itemName}`, late(r.promisedDate)] }))}
      />
      <ActionList
        title="Overdue job cards"
        href="/erp/job-cards"
        head={["Job", "Karigar", "Due"]}
        empty="No overdue job cards."
        rows={jobs.map((j) => ({ key: j.id, href: `/erp/job-cards/${j.id}`, cells: [j.jobNo, j.karigar.name, late(j.dueDate)] }))}
      />
      <ActionList
        title="Below re-order level"
        href="/erp/reorder"
        head={["Item", "Where", "Short by"]}
        empty="Stock is above every re-order level."
        rows={low.map((l) => ({ key: l.key, href: l.href, cells: [l.label, l.where, l.short] }))}
      />
    </div>
  );
}

async function RatesAndSales() {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const start = new Date(startOfDay.getTime() - 6 * DAY_MS);
  const [rates, vouchers, orders] = await Promise.all([
    currentRates(),
    db.voucher.findMany({ where: { type: "SALE", status: "POSTED", date: { gte: start } }, select: { date: true, total: true } }),
    db.order.findMany({ where: { createdAt: { gte: start }, paymentStatus: "PAID" }, select: { createdAt: true, total: true } }),
  ]);
  const days = new Map<string, { store: number; online: number }>();
  for (let i = 0; i < 7; i++) days.set(istDay(new Date(start.getTime() + i * DAY_MS)), { store: 0, online: 0 });
  for (const v of vouchers) {
    const d = days.get(istDay(v.date));
    if (d) d.store += Number(v.total);
  }
  for (const o of orders) {
    const d = days.get(istDay(o.createdAt));
    if (d) d.online += Number(o.total);
  }
  const rows = [...days.entries()].reverse();
  const rateRows = [...rates.entries()].sort(([a], [b]) => a.localeCompare(b));
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--erp-line)] px-4 py-2.5">
          <h2 className="text-[14px] font-semibold text-ink">Today&apos;s rates</h2>
          <Link href="/erp/metal-rates" className="text-[12.5px] text-[var(--erp-primary-strong)] hover:underline">Update</Link>
        </div>
        <table className="tbl">
          <thead><tr><th>Metal</th><th className="text-right">₹ / g</th></tr></thead>
          <tbody>
            {rateRows.map(([k, v]) => (
              <tr key={k}>
                <td>{k.replace("|", " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}</td>
                <td className="text-right">{money(v)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card overflow-hidden">
        <div className="border-b border-[var(--erp-line)] px-4 py-2.5">
          <h2 className="text-[14px] font-semibold text-ink">Sales, last 7 days</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Day</th><th className="text-right">Store</th><th className="text-right">Online</th><th className="text-right">Total</th></tr></thead>
            <tbody>
              {rows.map(([d, v]) => (
                <tr key={d}>
                  <td>{new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</td>
                  <td className="text-right">{rupees(v.store)}</td>
                  <td className="text-right">{rupees(v.online)}</td>
                  <td className="text-right font-semibold">{rupees(v.store + v.online)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
