import Link from "next/link";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { date, money } from "@/lib/format";
import { Badge, Section } from "@/components/ui";

/*
 * "Everything connected to this record" blocks for detail pages, so staff can move from a
 * product, customer, supplier, karigar or tag to its orders, jobs, bills and repairs in one click.
 * Each list is capped and only rendered when it has rows.
 */

const OPEN_SO = ["CONFIRMED", "IN_PRODUCTION", "READY"] as const;
const OPEN_JOB = ["PLANNED", "MATERIAL_ISSUED", "IN_PROCESS", "RECEIVED"] as const;
const OPEN_REPAIR = ["RECEIVED", "SENT_TO_KARIGAR", "READY"] as const;

function Mini({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Section title={title} actions={action} flush>
      <div className="overflow-x-auto">{children}</div>
    </Section>
  );
}

const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="font-mono text-gold-700 hover:underline">{children}</Link>
);

/* ───────────────────────── Product ───────────────────────── */

export async function ProductActivity({ productId, variantIds }: { productId: string; variantIds: string[] }) {
  const [byLoc, soLines, jobs, sales] = await Promise.all([
    db.inventoryItem.groupBy({ by: ["locationId"], where: { variantId: { in: variantIds }, status: "IN_STOCK" }, _count: true, _sum: { netWeight: true } }),
    db.salesOrderItem.findMany({
      where: { productId, order: { status: { in: [...OPEN_SO] } } },
      select: { id: true, description: true, pcs: true, order: { select: { id: true, orderNo: true, deliveryDate: true, status: true, account: { select: { name: true } } } } },
      orderBy: { order: { orderDate: "desc" } },
      take: 10,
    }),
    db.jobCard.findMany({
      where: { productId, status: { in: [...OPEN_JOB] } },
      select: { id: true, jobNo: true, quantity: true, dueDate: true, status: true, karigar: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    db.voucherItem.findMany({
      where: { variantId: { in: variantIds }, voucher: { type: "SALE", status: "POSTED" } },
      select: { id: true, item: { select: { tagNumber: true } }, amount: true, netWeight: true, voucher: { select: { id: true, number: true, date: true, partyName: true, account: { select: { name: true } } } } },
      orderBy: { voucher: { date: "desc" } },
      take: 8,
    }),
  ]);
  const locs = byLoc.length ? await db.location.findMany({ where: { id: { in: byLoc.map((l) => l.locationId) } }, select: { id: true, name: true } }) : [];
  return (
    <>
      <Mini title={`In stock (${byLoc.reduce((s, l) => s + l._count, 0)} pcs)`} action={<Link href={`/erp/tag-stock?product=${productId}`} className="text-[13px] text-gold-700 underline">Tags</Link>}>
        {byLoc.length ? (
          <table className="tbl text-sm"><thead><tr><th>Site</th><th className="text-right">Pcs</th><th className="text-right">Net g</th></tr></thead>
            <tbody>{byLoc.map((l) => <tr key={l.locationId}><td>{locs.find((x) => x.id === l.locationId)?.name ?? "—"}</td><td className="text-right">{l._count}</td><td className="text-right tabular-nums">{n(l._sum.netWeight).toFixed(3)}</td></tr>)}</tbody>
          </table>
        ) : <p className="px-4 py-3 text-sm text-muted">None in stock.</p>}
      </Mini>
      {soLines.length > 0 && (
        <Mini title="Open customer orders">
          <table className="tbl text-sm"><thead><tr><th>Order</th><th>Customer</th><th>Line</th><th className="text-right">Pcs</th><th>Delivery</th><th>Status</th><th /></tr></thead>
            <tbody>{soLines.map((l) => <tr key={l.id}><td><A href={`/erp/sales-orders/${l.order.id}`}>{l.order.orderNo}</A></td><td>{l.order.account.name}</td><td>{l.description}</td><td className="text-right">{l.pcs}</td><td>{l.order.deliveryDate ? date(l.order.deliveryDate) : "—"}</td><td><Badge value={l.order.status} /></td><td><Link href={`/erp/job-cards/new?order=${l.order.id}`} className="text-[13px] text-gold-700 underline">Job card</Link></td></tr>)}</tbody>
          </table>
        </Mini>
      )}
      {jobs.length > 0 && (
        <Mini title="In production">
          <table className="tbl text-sm"><thead><tr><th>Job</th><th>Karigar</th><th className="text-right">Qty</th><th>Due</th><th>Status</th></tr></thead>
            <tbody>{jobs.map((j) => <tr key={j.id}><td><A href={`/erp/job-cards/${j.id}`}>{j.jobNo}</A></td><td>{j.karigar.name}</td><td className="text-right">{j.quantity}</td><td>{j.dueDate ? date(j.dueDate) : "—"}</td><td><Badge value={j.status} /></td></tr>)}</tbody>
          </table>
        </Mini>
      )}
      {sales.length > 0 && (
        <Mini title="Recent sales">
          <table className="tbl text-sm"><thead><tr><th>Bill</th><th>Date</th><th>Customer</th><th>Tag</th><th className="text-right">Net g</th><th className="text-right">Amount</th></tr></thead>
            <tbody>{sales.map((s) => <tr key={s.id}><td><A href={`/erp/vouchers/${s.voucher.id}`}>{s.voucher.number}</A></td><td>{date(s.voucher.date)}</td><td>{s.voucher.account?.name ?? s.voucher.partyName ?? "Walk-in"}</td><td className="font-mono text-xs">{s.item?.tagNumber ?? ""}</td><td className="text-right tabular-nums">{n(s.netWeight).toFixed(3)}</td><td className="text-right">{money(s.amount)}</td></tr>)}</tbody>
          </table>
        </Mini>
      )}
    </>
  );
}

/* ───────────────────────── Account (customer / supplier / karigar) ───────────────────────── */

export async function AccountActivity({ accountId, kind }: { accountId: string; kind: string }) {
  const customer = kind === "CUSTOMER";
  const [orders, repairs, bills, jobs, pos, exchanges] = await Promise.all([
    customer
      ? db.salesOrder.findMany({ where: { accountId, status: { in: [...OPEN_SO] } }, select: { id: true, orderNo: true, deliveryDate: true, estimate: true, advance: true, status: true }, orderBy: { orderDate: "desc" }, take: 10 })
      : [],
    customer
      ? db.repair.findMany({ where: { accountId, status: { in: [...OPEN_REPAIR] } }, select: { id: true, repairNo: true, itemName: true, promisedDate: true, status: true }, orderBy: { createdAt: "desc" }, take: 10 })
      : [],
    db.voucher.findMany({
      where: { accountId, status: "POSTED", type: { in: ["SALE", "SALE_RETURN", "PURCHASE", "PURCHASE_RETURN", "ISSUE", "RECEIVE"] } },
      select: { id: true, number: true, type: true, date: true, total: true, _count: { select: { items: true } } },
      orderBy: { date: "desc" },
      take: 8,
    }),
    kind === "KARIGAR"
      ? db.jobCard.findMany({ where: { karigarId: accountId, status: { in: [...OPEN_JOB] } }, select: { id: true, jobNo: true, quantity: true, purity: true, dueDate: true, status: true }, orderBy: { createdAt: "desc" }, take: 10 })
      : [],
    kind === "SUPPLIER" || kind === "KARIGAR"
      ? db.purchaseOrder.findMany({ where: { supplierId: accountId, status: { notIn: ["RECEIVED", "CANCELLED"] } }, select: { id: true, poNo: true, orderDate: true, total: true, status: true }, orderBy: { orderDate: "desc" }, take: 10 })
      : [],
    customer
      ? db.exchange.findMany({ where: { accountId }, select: { id: true, exchangeNo: true, createdAt: true, finalValue: true, status: true }, orderBy: { createdAt: "desc" }, take: 5 })
      : [],
  ]);
  return (
    <>
      {orders.length > 0 && (
        <Mini title="Open orders">
          <table className="tbl text-sm"><thead><tr><th>Order</th><th>Delivery</th><th className="text-right">Estimate</th><th className="text-right">Advance</th><th>Status</th><th /></tr></thead>
            <tbody>{orders.map((o) => <tr key={o.id}><td><A href={`/erp/sales-orders/${o.id}`}>{o.orderNo}</A></td><td>{o.deliveryDate ? date(o.deliveryDate) : "—"}</td><td className="text-right">{money(o.estimate)}</td><td className="text-right">{money(o.advance)}</td><td><Badge value={o.status} /></td><td>{o.status === "READY" && <Link href={`/erp/vouchers/new?type=SALE&order=${o.id}`} className="text-[13px] text-gold-700 underline">Bill</Link>}</td></tr>)}</tbody>
          </table>
        </Mini>
      )}
      {repairs.length > 0 && (
        <Mini title="Repairs in progress">
          <table className="tbl text-sm"><thead><tr><th>Repair</th><th>Item</th><th>Promised</th><th>Status</th></tr></thead>
            <tbody>{repairs.map((r) => <tr key={r.id}><td><A href={`/erp/repairs/${r.id}`}>{r.repairNo}</A></td><td>{r.itemName}</td><td>{r.promisedDate ? date(r.promisedDate) : "—"}</td><td><Badge value={r.status} /></td></tr>)}</tbody>
          </table>
        </Mini>
      )}
      {jobs.length > 0 && (
        <Mini title="Jobs with this karigar">
          <table className="tbl text-sm"><thead><tr><th>Job</th><th>Purity</th><th className="text-right">Qty</th><th>Due</th><th>Status</th></tr></thead>
            <tbody>{jobs.map((j) => <tr key={j.id}><td><A href={`/erp/job-cards/${j.id}`}>{j.jobNo}</A></td><td>{j.purity}</td><td className="text-right">{j.quantity}</td><td className={j.dueDate && j.dueDate < new Date() ? "text-red-700" : ""}>{j.dueDate ? date(j.dueDate) : "—"}</td><td><Badge value={j.status} /></td></tr>)}</tbody>
          </table>
        </Mini>
      )}
      {pos.length > 0 && (
        <Mini title="Open purchase orders">
          <table className="tbl text-sm"><thead><tr><th>PO</th><th>Date</th><th className="text-right">Total</th><th>Status</th></tr></thead>
            <tbody>{pos.map((p) => <tr key={p.id}><td><A href={`/erp/purchase-orders/${p.id}`}>{p.poNo}</A></td><td>{date(p.orderDate)}</td><td className="text-right">{money(p.total)}</td><td><Badge value={p.status} /></td></tr>)}</tbody>
          </table>
        </Mini>
      )}
      {exchanges.length > 0 && (
        <Mini title="Exchanges & buybacks">
          <table className="tbl text-sm"><thead><tr><th>No.</th><th>Date</th><th className="text-right">Value</th><th>Status</th></tr></thead>
            <tbody>{exchanges.map((e) => <tr key={e.id}><td className="font-mono">{e.exchangeNo}</td><td>{date(e.createdAt)}</td><td className="text-right">{money(e.finalValue)}</td><td><Badge value={e.status} /></td></tr>)}</tbody>
          </table>
        </Mini>
      )}
      {bills.length > 0 && (
        <Mini title="Recent bills">
          <table className="tbl text-sm"><thead><tr><th>Voucher</th><th>Type</th><th>Date</th><th className="text-right">Lines</th><th className="text-right">Total</th></tr></thead>
            <tbody>{bills.map((b) => <tr key={b.id}><td><A href={`/erp/vouchers/${b.id}`}>{b.number}</A></td><td className="text-xs">{b.type.replace("_", " ").toLowerCase()}</td><td>{date(b.date)}</td><td className="text-right">{b._count.items}</td><td className="text-right">{money(b.total)}</td></tr>)}</tbody>
          </table>
        </Mini>
      )}
    </>
  );
}

/* ───────────────────────── Tag ───────────────────────── */

export async function TagActivity({ tag }: { tag: string }) {
  const [repairs, exchanges] = await Promise.all([
    db.repair.findMany({ where: { ourTag: tag }, select: { id: true, repairNo: true, createdAt: true, description: true, status: true, account: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 10 }),
    db.exchange.findMany({ where: { originalTag: tag }, select: { id: true, exchangeNo: true, createdAt: true, finalValue: true, status: true, account: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  if (!repairs.length && !exchanges.length) return null;
  return (
    <Mini title="After-sale history">
      <table className="tbl text-sm"><thead><tr><th>Date</th><th>Ref</th><th>What</th><th>Customer</th><th>Status</th></tr></thead>
        <tbody>
          {repairs.map((r) => <tr key={r.id}><td>{date(r.createdAt)}</td><td><A href={`/erp/repairs/${r.id}`}>{r.repairNo}</A></td><td>Repair: {r.description}</td><td>{r.account.name}</td><td><Badge value={r.status} /></td></tr>)}
          {exchanges.map((e) => <tr key={e.id}><td>{date(e.createdAt)}</td><td className="font-mono">{e.exchangeNo}</td><td>Exchange / buyback {money(e.finalValue)}</td><td>{e.account.name}</td><td><Badge value={e.status} /></td></tr>)}
        </tbody>
      </table>
    </Mini>
  );
}
