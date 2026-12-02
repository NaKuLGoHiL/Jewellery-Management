import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { can, requireStaff } from "@/lib/auth";
import { dateTime, grams, label, money } from "@/lib/format";
import { Badge, KV, PageHeader, Section } from "@/components/ui";
import { ActionForm, Submit } from "@/components/action-form";
import { advanceOrder, cancelOrder } from "../../order-actions";

const NEXT_LABEL: Record<string, string> = { CONFIRMED: "Mark packed", PACKED: "Ship order", SHIPPED: "Mark delivered" };

export default async function OrderDetail(props: PageProps<"/erp/orders/[id]">) {
  const me = await requireStaff("orders.view");
  const { id } = await props.params;
  const o = await db.order.findUnique({
    where: { id },
    include: {
      customer: true,
      items: { include: { variant: { include: { product: true } }, inventoryItem: { include: { location: true } } } },
      payments: { orderBy: { createdAt: "asc" } },
      events: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!o) notFound();
  const manage = can(me, "orders.manage");

  return (
    <>
      <PageHeader
        title={`Order ${o.orderNumber}`}
        back={{ href: "/erp/orders", label: "Online Orders" }}
        subtitle={`Placed ${dateTime(o.createdAt)}`}
        actions={<><Badge value={o.paymentStatus} /><Badge value={o.status} /></>}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Section title="Items & reserved pieces">
            <table className="tbl">
              <thead><tr><th>Product</th><th>Reserved piece</th><th>Pick from</th><th className="text-right">Price</th></tr></thead>
              <tbody>
                {o.items.map((it) => (
                  <tr key={it.id}>
                    <td>{it.variant.product.name}<p className="font-mono text-xs text-muted">{it.variant.sku}</p></td>
                    <td>
                      <Link href={`/erp/inventory/${it.inventoryItemId}`} className="font-mono text-gold-700 underline">{it.inventoryItem.tagNumber}</Link>
                      <p className="text-xs text-muted">{grams(it.inventoryItem.netWeight)} · <Badge value={it.inventoryItem.status} /></p>
                    </td>
                    <td>{it.inventoryItem.location.name}</td>
                    <td className="text-right text-xs">
                      <p>Metal {money(it.metalValue)}</p>
                      <p>Making {money(it.makingCharge)}</p>
                      {Number(it.stoneValue) > 0 && <p>Stones {money(it.stoneValue)}</p>}
                      <p className="text-sm font-semibold">{money(it.price)}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3 space-y-1 text-right text-sm">
              <p>Subtotal {money(o.subtotal)}</p>
              <p>GST {money(o.tax)}</p>
              <p className="text-lg font-semibold">Total {money(o.total)}</p>
            </div>
          </Section>

          <Section title="Payments">
            <table className="tbl">
              <thead><tr><th>When</th><th>Method</th><th>Reference</th><th>Status</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {o.payments.map((p) => (
                  <tr key={p.id}>
                    <td>{dateTime(p.createdAt)}</td>
                    <td>{p.method}</td>
                    <td className="font-mono text-xs">{p.gatewayRef ?? "—"}</td>
                    <td><Badge value={p.status} /></td>
                    <td className="text-right">{money(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Customer & delivery">
            <KV
              items={[
                ["Customer", o.customer?.name],
                ["Email", o.customer?.email],
                ["Ship to", o.shippingName],
                ["Phone", o.shippingPhone],
                ["Tracking", o.trackingNumber],
              ]}
            />
            {o.shippingAddress && <p className="mt-3 text-sm whitespace-pre-line">{o.shippingAddress}</p>}
          </Section>

          {manage && NEXT_LABEL[o.status] && (
            <Section title="Fulfilment">
              <ActionForm action={advanceOrder} className="space-y-2">
                <input type="hidden" name="id" value={o.id} />
                {o.status === "PACKED" && <input name="trackingNumber" placeholder="Courier tracking number" className="input" required />}
                <Submit className="btn-gold w-full">{NEXT_LABEL[o.status]}</Submit>
              </ActionForm>
            </Section>
          )}
          {manage && ["PENDING_PAYMENT", "CONFIRMED", "PACKED"].includes(o.status) && (
            <Section title="Cancel order">
              <ActionForm action={cancelOrder} className="space-y-2">
                <input type="hidden" name="id" value={o.id} />
                <input name="reason" placeholder="Reason" className="input" required />
                <Submit className="btn-danger w-full" confirm="Cancel this order, release the stock and refund the payment?">
                  Cancel & refund
                </Submit>
              </ActionForm>
            </Section>
          )}

          <Section title="Timeline">
            <ol className="space-y-3">
              {o.events.map((e) => (
                <li key={e.id} className="text-sm">
                  <p className="font-medium">{label(e.status)}</p>
                  {e.note && <p className="text-xs">{e.note}</p>}
                  <p className="text-xs text-muted">{dateTime(e.createdAt)}</p>
                </li>
              ))}
            </ol>
          </Section>
        </div>
      </div>
    </>
  );
}
