import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { OrderStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { getCustomer } from "@/lib/auth";
import { dateTime, grams, label, money } from "@/lib/format";
import { Badge } from "@/components/ui";

const STEPS: OrderStatus[] = ["CONFIRMED", "PACKED", "SHIPPED", "DELIVERED"];

export default async function OrderTracking(props: PageProps<"/account/orders/[orderNumber]">) {
  const customer = await getCustomer();
  if (!customer) redirect("/account/login");
  const { orderNumber } = await props.params;
  const o = await db.order.findFirst({
    where: { orderNumber, customerId: customer.id },
    include: {
      items: { include: { variant: { include: { product: true } }, inventoryItem: true } },
      events: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!o) notFound();
  const stepIndex = STEPS.indexOf(o.status);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/account" className="text-xs text-muted">← My orders</Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
        <h1 className="font-serif text-3xl font-semibold">Order {o.orderNumber}</h1>
        <div className="flex gap-2"><Badge value={o.paymentStatus} /><Badge value={o.status} /></div>
      </div>
      <p className="text-sm text-muted">Placed {dateTime(o.createdAt)}</p>

      {o.status === "PENDING_PAYMENT" && (
        <div className="mt-6 rounded-lg bg-amber-50 p-4 text-sm">
          Payment pending. <Link href={`/account/orders/${o.orderNumber}/pay`} className="font-medium underline">Complete payment</Link>
        </div>
      )}

      {stepIndex >= 0 && (
        <ol className="mt-8 grid grid-cols-4 gap-2 text-center text-xs">
          {STEPS.map((s, i) => (
            <li key={s}>
              <div className={`h-1.5 rounded ${i <= stepIndex ? "bg-gold-500" : "bg-line"}`} />
              <p className={`mt-2 ${i <= stepIndex ? "font-medium" : "text-muted"}`}>{label(s)}</p>
            </li>
          ))}
        </ol>
      )}
      {o.trackingNumber && <p className="mt-4 text-sm">Courier tracking number: <b className="font-mono">{o.trackingNumber}</b></p>}

      <div className="card mt-8 divide-y divide-line">
        {o.items.map((it) => (
          <div key={it.id} className="flex justify-between gap-3 p-4 text-sm">
            <div>
              <p className="font-medium">{it.variant.product.name}</p>
              <p className="text-xs text-muted">
                {it.variant.product.purity} {it.variant.product.metalType.toLowerCase()} · {grams(it.inventoryItem.netWeight)}
                {it.variant.size && ` · Size ${it.variant.size}`} · Tag {it.inventoryItem.tagNumber}
                {it.inventoryItem.huid && ` · HUID ${it.inventoryItem.huid}`}
              </p>
            </div>
            <p>{money(it.price)}</p>
          </div>
        ))}
        <div className="space-y-1 p-4 text-right text-sm">
          <p>Subtotal {money(o.subtotal)}</p>
          <p>GST {money(o.tax)}</p>
          <p className="text-base font-semibold">Total {money(o.total)}</p>
        </div>
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <div className="text-sm">
          <p className="mb-1 font-medium">Delivering to</p>
          <p>{o.shippingName} · {o.shippingPhone}</p>
          <p className="whitespace-pre-line text-muted">{o.shippingAddress}</p>
        </div>
        <div className="text-sm">
          <p className="mb-1 font-medium">Updates</p>
          <ul className="space-y-2">
            {o.events.map((e) => (
              <li key={e.id}>
                <span className="font-medium">{label(e.status)}</span> — {e.note}
                <p className="text-xs text-muted">{dateTime(e.createdAt)}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
