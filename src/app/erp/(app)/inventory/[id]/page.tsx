import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { dateTime, grams, label, money } from "@/lib/format";
import { computePrice, currentRates } from "@/lib/pricing";
import { Badge, KV, PageHeader, Section } from "@/components/ui";

export default async function ItemDetail(props: PageProps<"/erp/inventory/[id]">) {
  await requireStaff("inventory.view");
  const { id } = await props.params;
  const [item, rates] = await Promise.all([
    db.inventoryItem.findUnique({
      where: { id },
      include: {
        location: true,
        variant: { include: { product: true, stones: true } },
        orderItem: { include: { order: true } },
        movements: {
          include: { fromLocation: true, toLocation: true, user: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    currentRates(),
  ]);
  if (!item) notFound();
  const price = computePrice(rates, item.variant.product, item.netWeight, item.variant.stones);

  return (
    <>
      <PageHeader
        title={item.tagNumber}
        back={{ href: "/erp/inventory", label: "Inventory" }}
        subtitle={
          <Link href={`/erp/products/${item.variant.productId}`} className="hover:underline">
            {item.variant.product.name} · {item.variant.sku}
          </Link>
        }
        actions={<Badge value={item.status} />}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <Section title="Piece details">
          <KV
            items={[
              ["Location", item.location.name],
              ["Metal", `${label(item.variant.product.metalType)} ${item.variant.product.purity}`],
              ["Gross weight", grams(item.grossWeight)],
              ["Net weight", grams(item.netWeight)],
              ["HUID", item.huid],
              ["Certificate", item.certificateNo ? `${item.certificateNo} (${item.certLab ?? "—"})` : null],
              ["Cost price", item.costPrice ? money(item.costPrice) : null],
              ["Current price", money(price.total)],
              ["Received", dateTime(item.receivedAt)],
              ["Order", item.orderItem ? (
                item.orderItem.order.channel === "ONLINE"
                  ? <Link href={`/erp/orders/${item.orderItem.orderId}`} className="text-gold-700 underline">{item.orderItem.order.orderNumber}</Link>
                  : item.orderItem.order.orderNumber
              ) : null],
            ]}
          />
        </Section>
        <Section title="Movement history">
          <ol className="relative space-y-4 border-l border-line pl-4">
            {item.movements.map((m) => (
              <li key={m.id} className="text-sm">
                <span className="absolute -left-1.5 mt-1 h-3 w-3 rounded-full border-2 border-white bg-gold-500" />
                <p className="font-medium">
                  {label(m.type)} <span className="ml-1"><Badge value={m.statusAfter} /></span>
                </p>
                <p className="text-xs text-muted">
                  {m.fromLocation && m.toLocation && m.fromLocation.id !== m.toLocation.id
                    ? `${m.fromLocation.name} → ${m.toLocation.name}`
                    : (m.toLocation ?? m.fromLocation)?.name}
                  {m.reference && ` · ${m.reference}`}
                </p>
                {m.note && <p className="text-xs">“{m.note}”</p>}
                <p className="text-xs text-muted">{dateTime(m.createdAt)} · {m.user?.name ?? "Website"}</p>
              </li>
            ))}
          </ol>
        </Section>
      </div>
    </>
  );
}
