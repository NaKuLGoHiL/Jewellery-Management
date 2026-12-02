import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { date, money } from "@/lib/format";
import { Badge, PageHeader, Stat } from "@/components/ui";

export const metadata = { title: "Sales orders" };
const TABS = ["RETAIL", "HNI", "CORPORATE", "ONLINE"] as const;

export default async function SalesOrders({ searchParams }: PageProps<"/erp/sales-orders">) {
  await requireStaff("salesorders.manage");
  const sp = await searchParams;
  const tab = TABS.find((t) => t === sp.tab);
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const [orders, online, counts] = await Promise.all([
    tab === "ONLINE" ? [] : db.salesOrder.findMany({ where: { ...(tab ? { type: tab } : {}), ...(status ? { status: status as never } : {}) }, include: { account: true, location: true, _count: { select: { items: true, jobCards: true } } }, orderBy: { orderDate: "desc" } }),
    tab === "ONLINE" || !tab ? db.order.findMany({ where: { channel: "ONLINE" }, include: { customer: true, _count: { select: { items: true } } }, orderBy: { createdAt: "desc" }, take: tab ? 100 : 8 }) : [],
    db.salesOrder.groupBy({ by: ["status"], _count: true, _sum: { estimate: true, advance: true } }),
  ]);
  const c = (s: string) => counts.find((x) => x.status === s)?._count ?? 0;
  const advance = counts.filter((x) => x.status !== "DELIVERED" && x.status !== "CANCELLED").reduce((s, x) => s + Number(x._sum.advance ?? 0), 0);
  return (
    <div className="space-y-6">
      <PageHeader title="Sales order management" subtitle="Retail, HNI and corporate orders: estimate, advance, rate booking, production, allocation, billing. Online orders flow in from the storefront."
        actions={<><Link href="/erp/vouchers/new?type=QUOTATION" className="btn-outline">Quotation</Link><Link href="/erp/sales-orders/new" className="btn-primary">New order</Link></>} />
      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Confirmed" value={c("CONFIRMED")} /><Stat label="In production" value={c("IN_PRODUCTION")} /><Stat label="Ready to deliver" value={c("READY")} /><Stat label="Advances held" value={money(advance)} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Link href="/erp/sales-orders" className={`btn-sm rounded-full ${!tab ? "btn-primary" : "btn-outline"}`}>All</Link>
        {TABS.map((t) => <Link key={t} href={`?tab=${t}`} className={`btn-sm rounded-full ${tab === t ? "btn-primary" : "btn-outline"}`}>{t === "HNI" ? "HNI" : t.toLowerCase()}</Link>)}
        <span className="mx-2 text-stone-300">|</span>
        {["CONFIRMED", "IN_PRODUCTION", "READY", "DELIVERED", "CANCELLED"].map((s) => <Link key={s} href={`?${tab ? `tab=${tab}&` : ""}status=${s}`} className={`btn-sm rounded-full ${status === s ? "btn-gold" : "btn-outline"}`}>{s.replace("_", " ").toLowerCase()}</Link>)}
      </div>
      {tab !== "ONLINE" && (
        <div className="card overflow-x-auto">
          <table className="tbl text-sm">
            <thead><tr><th>Order</th><th>Date</th><th>Type</th><th>Customer</th><th>Store</th><th>Delivery</th><th className="text-right">Estimate</th><th className="text-right">Advance</th><th>Rate</th><th>Status</th></tr></thead>
            <tbody>{orders.map((o) => <tr key={o.id}><td><Link href={`/erp/sales-orders/${o.id}`} className="font-mono text-gold-700">{o.orderNo}</Link></td><td>{date(o.orderDate)}</td><td>{o.type}</td><td>{o.account.name}{o.poReference && <span className="block text-xs text-muted">PO {o.poReference}</span>}</td><td>{o.location.name}</td><td className={o.deliveryDate && o.deliveryDate < new Date() && !["DELIVERED", "CANCELLED"].includes(o.status) ? "text-red-700" : ""}>{o.deliveryDate ? date(o.deliveryDate) : "—"}</td><td className="text-right">{money(o.estimate)}</td><td className="text-right">{money(o.advance)}</td><td className="text-xs">{o.rateFixed ? "Booked" : "Open"}</td><td><Badge value={o.status} /></td></tr>)}</tbody>
          </table>
        </div>
      )}
      {online.length > 0 && (
        <>
          <h2 className="font-serif text-xl font-semibold">Online orders <Link href="/erp/orders" className="ml-2 text-sm font-normal text-gold-700 underline">fulfilment queue</Link></h2>
          <div className="card overflow-x-auto">
            <table className="tbl text-sm"><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th className="text-right">Items</th><th className="text-right">Total</th><th>Payment</th><th>Status</th></tr></thead>
              <tbody>{online.map((o) => <tr key={o.id}><td><Link href={`/erp/orders/${o.id}`} className="font-mono text-gold-700">{o.orderNumber}</Link></td><td>{date(o.createdAt)}</td><td>{o.customer?.name ?? o.shippingName}</td><td className="text-right">{o._count.items}</td><td className="text-right">{money(o.total)}</td><td><Badge value={o.paymentStatus} /></td><td><Badge value={o.status} /></td></tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
