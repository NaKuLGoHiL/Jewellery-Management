import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCustomer } from "@/lib/auth";
import { date, money } from "@/lib/format";
import { Badge } from "@/components/ui";
import { logoutCustomer } from "../actions";

export const metadata = { title: "My account" };

export default async function AccountPage() {
  const customer = await getCustomer();
  if (!customer) redirect("/account/login");
  const orders = await db.order.findMany({
    where: { customerId: customer.id },
    include: { items: { include: { variant: { include: { product: true } } } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="font-serif text-4xl font-semibold">Hello, {customer.name.split(" ")[0]}</h1>
          <p className="text-sm text-muted">{customer.email}</p>
        </div>
        <form action={logoutCustomer}><button className="btn-outline btn-sm">Sign out</button></form>
      </div>
      <h2 className="mt-10 mb-3 font-medium">Your orders</h2>
      {orders.length === 0 ? (
        <p className="text-sm text-muted">No orders yet. <Link href="/shop" className="underline">Start shopping</Link></p>
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/account/orders/${o.orderNumber}`} className="card flex flex-wrap items-center justify-between gap-3 p-4 hover:border-gold-300">
                <div>
                  <p className="font-mono text-sm font-medium">{o.orderNumber}</p>
                  <p className="text-xs text-muted">{date(o.createdAt)} · {o.items.map((i) => i.variant.product.name).join(", ")}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm">{money(o.total)}</span>
                  <Badge value={o.status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
