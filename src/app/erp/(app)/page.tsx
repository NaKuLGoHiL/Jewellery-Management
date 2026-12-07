import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarCheck, ClipboardList, Receipt, Repeat, ScanSearch, ShoppingCart, BarChart3, Wrench, TrendingUp,
  CheckSquare, Square,
} from "lucide-react";
import type { PermissionKey } from "@/lib/permissions";
import { db } from "@/lib/db";
import { can, requireStaff } from "@/lib/auth";
import { dateTime, grams, money } from "@/lib/format";
import { computePrice, currentRates } from "@/lib/pricing";
import { balances } from "@/lib/erp";
import { Badge, Stat } from "@/components/ui";
import { Card, FeedList, HeroCard, MiniCalendar, QuickTile, RingStat, Segmented, type CalendarEntry } from "@/components/erp/workspace";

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

const TILES: { href: string; label: string; icon: typeof Receipt; perm: PermissionKey; featured?: boolean }[] = [
  { href: "/erp/vouchers/new?type=SALE", label: "Sale Bill", icon: Receipt, perm: "vouchers.create", featured: true },
  { href: "/erp/sales-orders", label: "Sales Order", icon: ClipboardList, perm: "salesorders.manage" },
  { href: "/erp/repairs", label: "Repairs", icon: Wrench, perm: "repairs.manage" },
  { href: "/erp/exchange", label: "Exchange", icon: Repeat, perm: "exchange.manage" },
  { href: "/erp/vouchers/new?type=PURCHASE", label: "Purchase", icon: ShoppingCart, perm: "vouchers.create" },
  { href: "/erp/tag-query", label: "Tag Query", icon: ScanSearch, perm: "inventory.view" },
  { href: "/erp/reports", label: "Reports", icon: BarChart3, perm: "reports.view" },
  { href: "/erp/daily", label: "Daily Entry", icon: CalendarCheck, perm: "vouchers.create" },
];

const DAY_MS = 86400_000;
const istDay = (d: Date) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const humanize = (s: string) => s.replace(/[._]/g, " ").replace(/^\w/, (c) => c.toUpperCase());

type SP = Record<string, string | string[] | undefined>;
const str = (v: SP[string]) => (typeof v === "string" ? v : "");

export default async function Dashboard({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireStaff();
  if (!can(me, "dashboard.view")) {
    const target = LANDING.find(([perm]) => can(me, perm));
    redirect(target ? target[1] : "/erp/forbidden");
  }
  const sp = await searchParams;
  const tab = ["all", "pending", "done"].includes(str(sp.tab)) ? str(sp.tab) : "pending";
  const range = str(sp.range) === "month" ? "month" : "week";
  const monthParam = /^\d{4}-\d{2}$/.test(str(sp.month)) ? str(sp.month) : "";
  const month = monthParam ? new Date(`${monthParam}-01T00:00:00`) : new Date();
  const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
  const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 1);

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const startYesterday = new Date(startOfDay.getTime() - DAY_MS);
  const days = range === "month" ? 30 : 7;
  const rangeStart = new Date(startOfDay.getTime() - (days - 1) * DAY_MS);

  const hrefWith = (changes: Record<string, string>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ tab, range, month: monthParam, ...changes })) if (v) q.set(k, v);
    return `/erp?${q.toString()}`;
  };

  const [
    rates, inStockItems, statusCounts, saleToday, saleYesterday, onlineToday, onlineYesterday, approvals,
    soDue, repairsDue, jobsDue, posDue, audit, newStock, recentOrders, rangeVouchers, rangeOrders,
    ordersToShip, pendingDesigns, ordersOpen, repairsOpen, customerAcc, supplierAcc, cashBank,
  ] = await Promise.all([
    currentRates(),
    db.inventoryItem.findMany({
      where: { status: "IN_STOCK" },
      select: { netWeight: true, variant: { select: { stones: true, product: true } } },
    }),
    db.inventoryItem.groupBy({ by: ["status"], _count: true }),
    db.voucher.aggregate({ where: { type: "SALE", status: "POSTED", date: { gte: startOfDay } }, _sum: { total: true }, _count: true }),
    db.voucher.aggregate({ where: { type: "SALE", status: "POSTED", date: { gte: startYesterday, lt: startOfDay } }, _sum: { total: true } }),
    db.order.aggregate({ where: { createdAt: { gte: startOfDay }, paymentStatus: "PAID" }, _sum: { total: true }, _count: true }),
    db.order.aggregate({ where: { createdAt: { gte: startYesterday, lt: startOfDay }, paymentStatus: "PAID" }, _sum: { total: true } }),
    can(me, "approvals.decide")
      ? db.approvalRequest.findMany({
          where: tab === "pending" ? { status: "PENDING" } : tab === "done" ? { status: { not: "PENDING" } } : {},
          orderBy: { createdAt: "desc" },
          take: 4,
        })
      : Promise.resolve([]),
    db.salesOrder.findMany({
      where: { deliveryDate: { gte: monthStart, lt: monthEnd }, status: { notIn: ["DELIVERED", "CANCELLED"] } },
      select: { id: true, orderNo: true, deliveryDate: true },
    }),
    db.repair.findMany({
      where: { promisedDate: { gte: monthStart, lt: monthEnd }, status: { notIn: ["DELIVERED", "CANCELLED"] } },
      select: { id: true, repairNo: true, promisedDate: true },
    }),
    db.jobCard.findMany({
      where: { dueDate: { gte: monthStart, lt: monthEnd }, status: { notIn: ["COMPLETED", "CANCELLED"] } },
      select: { id: true, jobNo: true, dueDate: true },
    }),
    db.purchaseOrder.findMany({
      where: { expectedDate: { gte: monthStart, lt: monthEnd }, status: { notIn: ["RECEIVED", "CANCELLED"] } },
      select: { id: true, poNo: true, expectedDate: true },
    }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 5, include: { user: { select: { name: true } } } }),
    db.inventoryItem.findMany({
      orderBy: { receivedAt: "desc" },
      take: 5,
      select: { tagNumber: true, receivedAt: true, variant: { select: { product: { select: { name: true } } } } },
    }),
    db.order.findMany({ where: { channel: "ONLINE" }, include: { customer: true }, orderBy: { createdAt: "desc" }, take: 5 }),
    db.voucher.findMany({ where: { type: "SALE", status: "POSTED", date: { gte: rangeStart } }, select: { date: true, total: true } }),
    db.order.findMany({ where: { createdAt: { gte: rangeStart }, paymentStatus: "PAID" }, select: { createdAt: true, total: true } }),
    db.order.count({ where: { channel: "ONLINE", status: { in: ["CONFIRMED", "PACKED"] } } }),
    db.design.count({ where: { status: "SUBMITTED" } }),
    db.salesOrder.count({ where: { status: { in: ["CONFIRMED", "IN_PRODUCTION", "READY"] } } }),
    db.repair.count({ where: { status: { in: ["RECEIVED", "SENT_TO_KARIGAR", "READY"] } } }),
    db.account.findMany({ where: { kind: "CUSTOMER" }, select: { id: true } }),
    db.account.findMany({ where: { kind: { in: ["SUPPLIER", "KARIGAR"] } }, select: { id: true } }),
    db.account.findMany({ where: { kind: { in: ["CASH", "BANK"] } }, select: { id: true } }),
  ]);

  // ── Money position ──
  const bal = await balances([...customerAcc, ...supplierAcc, ...cashBank].map((a) => a.id));
  const receivable = customerAcc.reduce((s, a) => s + Math.max(0, bal.get(a.id)?.amount ?? 0), 0);
  const customersDue = customerAcc.filter((a) => (bal.get(a.id)?.amount ?? 0) > 0).length;
  const payable = supplierAcc.reduce((s, a) => s + Math.max(0, -(bal.get(a.id)?.amount ?? 0)), 0);
  const cash = cashBank.reduce((s, a) => s + Math.max(0, bal.get(a.id)?.amount ?? 0), 0);

  // ── Today vs yesterday ──
  const today = Number(saleToday._sum.total ?? 0) + Number(onlineToday._sum.total ?? 0);
  const yesterday = Number(saleYesterday._sum.total ?? 0) + Number(onlineYesterday._sum.total ?? 0);
  const [rupees, paise] = money(today).split(".");

  // ── Stock ──
  const count = (s: string) => statusCounts.find((x) => x.status === s)?._count ?? 0;
  const live = ["IN_STOCK", "RESERVED", "ON_APPROVAL", "IN_TRANSIT"].reduce((s, k) => s + count(k), 0);
  const stockValue = inStockItems.reduce((s, i) => s + computePrice(rates, i.variant.product, i.netWeight, i.variant.stones).price, 0);
  const metalGrams = inStockItems.reduce((s, i) => s + Number(i.netWeight), 0);

  // ── Calendar ──
  const entries: CalendarEntry[] = [
    ...soDue.map((x) => ({ date: x.deliveryDate!, title: `Sales order ${x.orderNo} due`, href: `/erp/sales-orders/${x.id}` })),
    ...repairsDue.map((x) => ({ date: x.promisedDate!, title: `Repair ${x.repairNo} promised`, href: `/erp/repairs/${x.id}` })),
    ...jobsDue.map((x) => ({ date: x.dueDate!, title: `Job card ${x.jobNo} due`, href: `/erp/job-cards/${x.id}` })),
    ...posDue.map((x) => ({ date: x.expectedDate!, title: `PO ${x.poNo} expected`, href: `/erp/purchase-orders/${x.id}` })),
  ];

  // ── Daily sales chart ──
  const buckets = new Map<string, number>();
  for (let i = 0; i < days; i++) buckets.set(istDay(new Date(rangeStart.getTime() + i * DAY_MS)), 0);
  for (const v of rangeVouchers) buckets.set(istDay(v.date), (buckets.get(istDay(v.date)) ?? 0) + Number(v.total));
  for (const o of rangeOrders) buckets.set(istDay(o.createdAt), (buckets.get(istDay(o.createdAt)) ?? 0) + Number(o.total));
  const series = [...buckets.entries()];
  const peak = Math.max(1, ...series.map(([, v]) => v));
  const rangeTotal = series.reduce((s, [, v]) => s + v, 0);

  const tiles = TILES.filter((t) => can(me, t.perm));

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.9fr)]">
      {/* ───── Column 1 ───── */}
      <div className="space-y-5">
        <HeroCard
          value={rupees}
          valueMuted={paise ? `.${paise}` : undefined}
          caption={
            <>
              <b className="font-semibold">Sales today</b> · {saleToday._count} store bills, {onlineToday._count} online
              {yesterday > 0 && <> · {Math.round((today / yesterday) * 100)}% of yesterday</>}
            </>
          }
          action={can(me, "vouchers.create") ? { href: "/erp/vouchers/new?type=SALE", label: "New sale bill", icon: Receipt } : undefined}
          progress={yesterday > 0 ? today / yesterday : today > 0 ? 1 : 0}
          icon={TrendingUp}
        />

        {tiles.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {tiles.map((t) => (
              <QuickTile key={t.href} href={t.href} label={t.label} icon={t.icon} featured={t.featured} />
            ))}
          </div>
        )}

        {can(me, "approvals.decide") && (
          <Card
            title="Pending approvals"
            actions={
              <Segmented
                label="Approval filter"
                current={tab}
                hrefFor={(v) => hrefWith({ tab: v })}
                options={[
                  { value: "all", label: "All" },
                  { value: "pending", label: "Pending" },
                  { value: "done", label: "Done" },
                ]}
              />
            }
          >
            <ul className="divide-y divide-[var(--erp-line)]">
              {approvals.map((a) => (
                <li key={a.id}>
                  <Link href="/erp/approvals" className="flex items-start gap-3 py-3 text-[14.5px] text-ink hover:text-[var(--erp-primary-strong)]">
                    {a.status === "PENDING" ? (
                      <Square size={18} className="mt-0.5 shrink-0 text-stone-400" aria-hidden />
                    ) : (
                      <CheckSquare size={18} className="mt-0.5 shrink-0 text-[var(--erp-primary)]" aria-hidden />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{a.summary}</span>
                      <span className="text-[12px] text-muted">
                        {a.requestedBy} · {dateTime(a.createdAt)}
                      </span>
                    </span>
                    <Badge value={a.status} />
                  </Link>
                </li>
              ))}
              {approvals.length === 0 && <li className="py-6 text-center text-[13px] text-muted">Nothing here.</li>}
            </ul>
            <Link href="/erp/approvals" className="mt-2 inline-block text-[14px] text-stone-500 hover:text-[var(--erp-primary-strong)]">
              + View all approvals
            </Link>
          </Card>
        )}
      </div>

      {/* ───── Column 2 ───── */}
      <div className="space-y-5">
        <Card title="Upcoming dates">
          <MiniCalendar month={month} entries={entries} hrefForMonth={(ym) => hrefWith({ month: ym })} />
        </Card>
        <FeedList
          sections={[
            {
              title: "Recent activity",
              tint: "green",
              items: audit.map((a) => ({
                label: `${a.user?.name ?? "System"} · ${humanize(a.action)}`,
                href: can(me, "audit.view") ? "/erp/audit" : "/erp",
                meta: dateTime(a.createdAt),
              })),
            },
            {
              title: "New stock",
              tint: "sky",
              items: newStock.map((i) => ({
                label: `${i.tagNumber} · ${i.variant.product.name}`,
                href: `/erp/tag-query?tag=${encodeURIComponent(i.tagNumber)}`,
              })),
            },
            {
              title: "Online orders",
              tint: "slate",
              items: recentOrders.map((o) => ({
                label: `${o.orderNumber} · ${o.customer?.name ?? "Guest"}`,
                href: `/erp/orders/${o.id}`,
                meta: money(o.total),
              })),
            },
          ]}
        />
      </div>

      {/* ───── Column 3 ───── */}
      <div className="min-w-0 space-y-5 lg:col-span-2 lg:grid lg:grid-cols-2 lg:gap-5 lg:space-y-0 xl:col-span-1 xl:block xl:space-y-5">
        <Card title="Stock health" actions={<Link href="/erp/tag-stock" className="text-[13px] font-medium text-[var(--erp-primary)]">Tag stock</Link>}>
          <RingStat
            centerTitle={`${live ? Math.round((count("IN_STOCK") / live) * 100) : 0}%`}
            centerSub="on the shelf"
            segments={[
              { label: "In stock", value: count("IN_STOCK"), color: "#2e7d5b" },
              { label: "Reserved", value: count("RESERVED"), color: "#a9853f" },
              { label: "On approval", value: count("ON_APPROVAL"), color: "#35607e" },
              { label: "In transit", value: count("IN_TRANSIT"), color: "#a99d8b" },
            ]}
          />
        </Card>

        <Card title="Money position" actions={<Link href="/erp/reports/outstanding-receivable" className="text-[13px] font-medium text-[var(--erp-primary)]">Report</Link>}>
          <RingStat
            centerTitle={money(receivable).split(".")[0]}
            centerSub="receivable"
            callout={customersDue ? `${customersDue} due` : undefined}
            segments={[
              { label: "Receivable", value: Math.round(receivable), color: "#2e7d5b" },
              { label: "Payable", value: Math.round(payable), color: "#a8402f" },
              { label: "Cash & bank", value: Math.round(cash), color: "#a9853f" },
            ]}
          />
        </Card>

        <Card
          title="Performance"
          className="lg:col-span-2 xl:col-span-1"
          actions={
            <Segmented
              label="Performance range"
              current={range}
              hrefFor={(v) => hrefWith({ range: v })}
              options={[
                { value: "week", label: "This week" },
                { value: "month", label: "30 days" },
              ]}
            />
          }
        >
          <p className="text-[24px] font-bold text-ink tabular-nums">{money(rangeTotal).split(".")[0]}</p>
          <p className="text-[12px] text-muted">store bills + paid online orders</p>
          <div className="mt-4 flex h-32 items-end gap-1" role="img" aria-label={`Daily sales for the last ${days} days`}>
            {series.map(([d, v], i) => (
              <div key={d} className="group relative flex h-full flex-1 items-end">
                <div
                  className={`w-full rounded-t-md transition-opacity group-hover:opacity-80 ${i === series.length - 1 ? "bg-[var(--erp-accent)]" : "bg-gradient-to-t from-[var(--erp-primary)] to-[#c9a45c]"}`}
                  style={{ height: `${Math.max(3, (v / peak) * 100)}%` }}
                  title={`${d}: ${money(v)}`}
                />
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-stone-400">
            <span>{series[0]?.[0].slice(5)}</span>
            <span>{series.at(-1)?.[0].slice(5)}</span>
          </div>
        </Card>
      </div>

      {/* ───── Summary row ───── */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:col-span-2 xl:col-span-3 2xl:grid-cols-6">
        <Stat label="Stock value" value={money(stockValue).split(".")[0]} hint={`${inStockItems.length} pcs · ${grams(metalGrams)}`} />
        <Link href="/erp/reports/outstanding-payable"><Stat label="Payables" value={money(payable).split(".")[0]} /></Link>
        <Link href="/erp/orders"><Stat label="Orders to ship" value={ordersToShip} hint="Confirmed or packed" /></Link>
        <Link href="/erp/sales-orders"><Stat label="Open sales orders" value={ordersOpen} /></Link>
        <Link href="/erp/repairs"><Stat label="Repairs in progress" value={repairsOpen} /></Link>
        <Link href="/erp/designs"><Stat label="Designs to approve" value={pendingDesigns} /></Link>
      </div>
    </div>
  );
}
