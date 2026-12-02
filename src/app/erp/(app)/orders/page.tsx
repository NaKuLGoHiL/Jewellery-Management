import Link from "next/link";
import type { OrderStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { dateTime, label, money } from "@/lib/format";
import { Badge, Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Online Orders" };

const STATUSES: OrderStatus[] = ["PENDING_PAYMENT", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"];

export default async function OrdersPage(props: PageProps<"/erp/orders">) {
  await requireStaff("orders.view");
  const sp = await props.searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = STATUSES.includes(sp.status as OrderStatus) ? (sp.status as OrderStatus) : undefined;
  const where: Prisma.OrderWhereInput = {
    channel: "ONLINE",
    status,
    ...(q && {
      OR: [
        { orderNumber: { contains: q, mode: "insensitive" } },
        { customer: { name: { contains: q, mode: "insensitive" } } },
        { customer: { email: { contains: q, mode: "insensitive" } } },
      ],
    }),
  };
  const [orders, counts] = await Promise.all([
    db.order.findMany({
      where,
      include: { customer: true, _count: { select: { items: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.order.groupBy({ by: ["status"], where: { channel: "ONLINE" }, _count: true }),
  ]);

  return (
    <>
      <PageHeader title="Online Orders" subtitle="Website orders: payment, reservation, packing, dispatch and delivery." />
      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/erp/orders" className={!status ? "btn-primary btn-sm" : "btn-outline btn-sm"}>All</Link>
        {STATUSES.map((s) => (
          <Link key={s} href={`/erp/orders?status=${s}`} className={status === s ? "btn-primary btn-sm" : "btn-outline btn-sm"}>
            {label(s)} ({counts.find((c) => c.status === s)?._count ?? 0})
          </Link>
        ))}
      </div>
      <form className="mb-4 flex gap-2">
        <input name="q" defaultValue={q} placeholder="Order number, customer name or email…" className="input max-w-sm" />
        {status && <input type="hidden" name="status" value={status} />}
        <button className="btn-outline">Search</button>
      </form>
      {orders.length === 0 ? (
        <Empty>No orders yet.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Order</th><th>Placed</th><th>Customer</th><th>Items</th><th className="text-right">Total</th><th>Payment</th><th>Status</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-cream/40">
                  <td><Link href={`/erp/orders/${o.id}`} className="font-mono font-medium hover:text-gold-700">{o.orderNumber}</Link></td>
                  <td className="whitespace-nowrap">{dateTime(o.createdAt)}</td>
                  <td>{o.customer?.name}<p className="text-xs text-muted">{o.customer?.email}</p></td>
                  <td>{o._count.items}</td>
                  <td className="text-right">{money(o.total)}</td>
                  <td><Badge value={o.paymentStatus} /></td>
                  <td><Badge value={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
