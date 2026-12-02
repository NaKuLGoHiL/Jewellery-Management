import Link from "next/link";
import { redirect } from "next/navigation";
import type { PermissionKey } from "@/lib/permissions";
import { db } from "@/lib/db";
import { can, requireStaff } from "@/lib/auth";
import { dateTime, grams, label, money } from "@/lib/format";
import { computePrice, currentRates } from "@/lib/pricing";
import { balances, drcr } from "@/lib/erp";
import { Badge, PageHeader, Section, Stat } from "@/components/ui";

export const metadata = { title: "Dashboard" };

function reportWindows() {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  return { startOfDay, since30: new Date(startOfDay.getTime() - 30 * 86400_000) };
}

// Where to send users whose role has no dashboard (e.g. store staff, designers)
const LANDING: [PermissionKey, string][] = [
  ["inventory.sell", "/erp/inventory"],
  ["designs.view", "/erp/designs"],
  ["orders.view", "/erp/orders"],
  ["inventory.view", "/erp/inventory"],
  ["products.view", "/erp/products"],
  ["users.manage", "/erp/users"],
];

export default async function Dashboard() {
  const me = await requireStaff();
  if (!can(me, "dashboard.view")) {
    const target = LANDING.find(([perm]) => can(me, perm));
    redirect(target ? target[1] : "/erp/forbidden");
  }
  const { startOfDay, since30 } = reportWindows();

  const [rates, inStock, pendingDesigns, ordersToShip, todaySales, sales30, byLocation, byCategory, recentOrders, lowStock] =
    await Promise.all([
      currentRates(),
      db.inventoryItem.findMany({
        where: { status: "IN_STOCK" },
        select: { netWeight: true, variant: { select: { stones: true, product: true } } },
      }),
      db.design.count({ where: { status: "SUBMITTED" } }),
      db.order.count({ where: { channel: "ONLINE", status: { in: ["CONFIRMED", "PACKED"] } } }),
      db.order.aggregate({ where: { createdAt: { gte: startOfDay }, paymentStatus: "PAID" }, _sum: { total: true }, _count: true }),
      db.order.groupBy({ by: ["channel"], where: { createdAt: { gte: since30 }, paymentStatus: "PAID" }, _sum: { total: true }, _count: true }),
      db.location.findMany({
        include: { _count: { select: { items: { where: { status: "IN_STOCK" } } } } },
        orderBy: { name: "asc" },
      }),
      db.category.findMany({
        include: { products: { select: { variants: { select: { _count: { select: { inventoryItems: { where: { status: "IN_STOCK" } } } } } } } } },
      }),
      db.order.findMany({ where: { channel: "ONLINE" }, include: { customer: true }, orderBy: { createdAt: "desc" }, take: 6 }),
      db.productVariant.findMany({
        where: { active: true, product: { status: "ACTIVE" }, inventoryItems: { none: { status: "IN_STOCK" } } },
        include: { product: true },
        take: 8,
      }),
    ]);

  // ── ERP operations (M17) ──
  const [saleToday, saleByStore, jobs, repairsOpen, ordersOpen, approvalsPending, approvalOut, customerAcc, supplierAcc, cashBank] = await Promise.all([
    db.voucher.aggregate({ where: { type: "SALE", status: "POSTED", date: { gte: startOfDay } }, _sum: { total: true }, _count: true }),
    db.voucher.groupBy({ by: ["locationId"], where: { type: "SALE", status: "POSTED", date: { gte: since30 } }, _sum: { total: true } }),
    db.jobCard.groupBy({ by: ["status"], where: { status: { notIn: ["COMPLETED", "CANCELLED"] } }, _count: true }),
    db.repair.count({ where: { status: { in: ["RECEIVED", "SENT_TO_KARIGAR", "READY"] } } }),
    db.salesOrder.count({ where: { status: { in: ["CONFIRMED", "IN_PRODUCTION", "READY"] } } }),
    db.approvalRequest.count({ where: { status: "PENDING" } }),
    db.inventoryItem.count({ where: { status: "ON_APPROVAL" } }),
    db.account.findMany({ where: { kind: "CUSTOMER" }, select: { id: true } }),
    db.account.findMany({ where: { kind: { in: ["SUPPLIER", "KARIGAR"] } }, select: { id: true } }),
    db.account.findMany({ where: { kind: { in: ["CASH", "BANK"] } }, select: { id: true, name: true } }),
  ]);
  const bal = await balances([...customerAcc, ...supplierAcc, ...cashBank].map((a) => a.id));
  const receivable = customerAcc.reduce((s, a) => s + Math.max(0, bal.get(a.id)?.amount ?? 0), 0);
  const payable = supplierAcc.reduce((s, a) => s + Math.max(0, -(bal.get(a.id)?.amount ?? 0)), 0);
  const locName = new Map(byLocation.map((l) => [l.id, l.name]));
  const maxStore = Math.max(1, ...saleByStore.map((x) => Number(x._sum.total ?? 0)));

  const stockValue = inStock.reduce((s, i) => s + computePrice(rates, i.variant.product, i.netWeight, i.variant.stones).price, 0);
  const metalGrams = inStock.reduce((s, i) => s + Number(i.netWeight), 0);
  const maxLoc = Math.max(1, ...byLocation.map((l) => l._count.items));
  const cats = byCategory
    .map((c) => ({ name: c.name, count: c.products.flatMap((p) => p.variants).reduce((s, v) => s + v._count.inventoryItems, 0) }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);
  const maxCat = Math.max(1, ...cats.map((c) => c.count));
  const online30 = sales30.find((s) => s.channel === "ONLINE");
  const store30 = sales30.find((s) => s.channel === "STORE");

  return (
    <>
      <PageHeader title={`Welcome, ${me.name.split(" ")[0]}`} subtitle={`${me.roleName} · live business overview`} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Sales today" value={money(Number(todaySales._sum.total ?? 0) + Number(saleToday._sum.total ?? 0))} hint={`${saleToday._count} store bills · ${todaySales._count} online`} />
        <Stat label="Stock value (retail, ex-GST)" value={money(stockValue)} hint={`${inStock.length} pieces · ${grams(metalGrams)}`} />
        <Stat label="Orders to ship" value={ordersToShip} hint="Confirmed or packed" />
        <Stat label="Designs awaiting approval" value={pendingDesigns} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-6">
        <Link href="/erp/reports/outstanding-receivable"><Stat label="Receivables" value={money(receivable)} /></Link>
        <Link href="/erp/reports/outstanding-payable"><Stat label="Payables" value={money(payable)} /></Link>
        <Link href="/erp/sales-orders"><Stat label="Open sales orders" value={ordersOpen} /></Link>
        <Link href="/erp/repairs"><Stat label="Repairs in progress" value={repairsOpen} /></Link>
        <Link href="/erp/consignment"><Stat label="Out on approval" value={approvalOut} /></Link>
        <Link href="/erp/approvals"><Stat label="Pending approvals" value={approvalsPending} /></Link>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Section title="Store sales · 30 days" actions={<Link href="/erp/reports/sales-by-store" className="text-xs text-gold-700">Report</Link>}>
          <ul className="space-y-2">
            {saleByStore.map((x) => (
              <li key={x.locationId ?? "none"} className="text-sm">
                <div className="flex justify-between"><span>{locName.get(x.locationId ?? "") ?? "—"}</span><span>{money(x._sum.total)}</span></div>
                <div className="mt-1 h-2 rounded bg-cream"><div className="bar-grow h-2 rounded bg-gradient-to-r from-emerald-300 to-emerald-600" style={{ width: `${(Number(x._sum.total ?? 0) / maxStore) * 100}%` }} /></div>
              </li>
            ))}
            {saleByStore.length === 0 && <li className="text-sm text-muted">No store bills yet.</li>}
          </ul>
        </Section>
        <Section title="Production pipeline" actions={<Link href="/erp/production" className="text-xs text-gold-700">Planning</Link>}>
          <ul className="space-y-1 text-sm">
            {["PLANNED", "MATERIAL_ISSUED", "IN_PROCESS", "RECEIVED"].map((st) => (
              <li key={st} className="flex justify-between"><Badge value={st} /><b>{jobs.find((j) => j.status === st)?._count ?? 0}</b></li>
            ))}
          </ul>
        </Section>
        <Section title="Cash & bank">
          <ul className="space-y-1 text-sm">
            {cashBank.map((a) => <li key={a.id} className="flex justify-between"><Link href={`/erp/accounts/${a.id}`} className="hover:text-gold-700">{a.name}</Link><span>{drcr(bal.get(a.id)?.amount ?? 0)}</span></li>)}
          </ul>
        </Section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Section title="Sales · last 30 days">
          <div className="space-y-3 text-sm">
            {[
              ["Online", online30],
              ["Stores", store30],
            ].map(([name, s]) => {
              const row = s as (typeof sales30)[number] | undefined;
              return (
                <div key={name as string} className="flex items-baseline justify-between">
                  <span>{name as string}</span>
                  <span><b>{money(row?._sum.total)}</b> <span className="text-xs text-muted">· {row?._count ?? 0} orders</span></span>
                </div>
              );
            })}
          </div>
          <div className="mt-4 border-t border-line pt-3">
            <p className="mb-2 text-xs font-medium text-muted uppercase">Today&apos;s metal rates</p>
            {[...rates.entries()].map(([k, v]) => (
              <p key={k} className="flex justify-between text-sm">
                <span>{label(k.split("|")[0])} {k.split("|")[1]}</span>
                <span>{money(v)}/g</span>
              </p>
            ))}
          </div>
        </Section>

        <Section title="Stock by location">
          <ul className="space-y-2">
            {byLocation.map((l) => (
              <li key={l.id} className="text-sm">
                <div className="flex justify-between"><span>{l.name}</span><span>{l._count.items}</span></div>
                <div className="mt-1 h-2 rounded bg-cream">
                  <div className="bar-grow h-2 rounded bg-gradient-to-r from-gold-300 to-gold-600" style={{ width: `${(l._count.items / maxLoc) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Stock by category">
          <ul className="space-y-2">
            {cats.map((c) => (
              <li key={c.name} className="text-sm">
                <div className="flex justify-between"><span>{c.name}</span><span>{c.count}</span></div>
                <div className="mt-1 h-2 rounded bg-cream">
                  <div className="bar-grow h-2 rounded bg-gradient-to-r from-stone-500 to-stone-800" style={{ width: `${(c.count / maxCat) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {can(me, "orders.view") && (
          <Section title="Recent online orders" actions={<Link href="/erp/orders" className="text-xs text-gold-700">View all</Link>}>
            <table className="tbl">
              <tbody>
                {recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td><Link href={`/erp/orders/${o.id}`} className="font-mono hover:text-gold-700">{o.orderNumber}</Link><p className="text-xs text-muted">{dateTime(o.createdAt)}</p></td>
                    <td>{o.customer?.name}</td>
                    <td className="text-right">{money(o.total)}</td>
                    <td><Badge value={o.status} /></td>
                  </tr>
                ))}
                {recentOrders.length === 0 && <tr><td className="text-muted">No online orders yet.</td></tr>}
              </tbody>
            </table>
          </Section>
        )}
        <Section title="Out of stock SKUs">
          <ul className="space-y-1 text-sm">
            {lowStock.map((v) => (
              <li key={v.id} className="flex justify-between">
                <Link href={`/erp/products/${v.productId}`} className="hover:text-gold-700">{v.product.name}</Link>
                <span className="font-mono text-xs text-muted">{v.sku}</span>
              </li>
            ))}
            {lowStock.length === 0 && <li className="text-muted">Every active SKU has stock.</li>}
          </ul>
        </Section>
      </div>
    </>
  );
}
