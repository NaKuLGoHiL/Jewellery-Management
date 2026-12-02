import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { date, money } from "@/lib/format";
import { Badge, PageHeader } from "@/components/ui";

export const metadata = { title: "Purchase orders" };

export default async function PurchaseOrders() {
  await requireStaff("procurement.manage");
  const [pos, grns] = await Promise.all([
    db.purchaseOrder.findMany({ include: { supplier: true, _count: { select: { items: true, grns: true } } }, orderBy: { createdAt: "desc" } }),
    db.goodsReceipt.findMany({ include: { supplier: true }, orderBy: { date: "desc" }, take: 20 }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title="Procurement" subtitle="Purchase request → purchase order → goods receipt (GRN) → QC → stock → supplier bill."
        actions={<><Link href="/erp/purchase-requests" className="btn-outline">Purchase requests</Link><Link href="/erp/vouchers/new?type=PURCHASE" className="btn-outline">Purchase bill (punch-in)</Link><Link href="/erp/purchase-orders/new" className="btn-primary">New PO</Link></>} />
      <div className="card overflow-x-auto">
        <table className="tbl text-sm">
          <thead><tr><th>PO</th><th>Date</th><th>Supplier</th><th>Expected</th><th className="text-right">Lines</th><th className="text-right">GRNs</th><th className="text-right">Total</th><th>Status</th></tr></thead>
          <tbody>{pos.map((p) => <tr key={p.id}><td><Link href={`/erp/purchase-orders/${p.id}`} className="font-mono text-gold-700">{p.poNo}</Link></td><td>{date(p.orderDate)}</td><td>{p.supplier.name}</td><td>{p.expectedDate ? date(p.expectedDate) : "—"}</td><td className="text-right">{p._count.items}</td><td className="text-right">{p._count.grns}</td><td className="text-right">{money(p.total)}</td><td><Badge value={p.status} /></td></tr>)}</tbody>
        </table>
      </div>
      <h2 className="font-serif text-xl font-semibold">Recent goods receipts</h2>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm">
          <thead><tr><th>GRN</th><th>Date</th><th>Supplier</th><th>Supplier invoice</th><th>Status</th><th>Bill</th></tr></thead>
          <tbody>{grns.map((g) => <tr key={g.id}><td><Link href={`/erp/grn/${g.id}`} className="font-mono text-gold-700">{g.grnNo}</Link></td><td>{date(g.date)}</td><td>{g.supplier.name}</td><td>{g.supplierInvoiceNo ?? "—"}</td><td><Badge value={g.status} /></td><td>{g.purchaseVoucherId ? <Link className="text-gold-700 underline" href={`/erp/vouchers/${g.purchaseVoucherId}`}>Booked</Link> : "—"}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
