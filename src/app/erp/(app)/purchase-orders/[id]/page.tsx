import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { date, money } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, KV, PageHeader, Section } from "@/components/ui";
import { createGRN, setPOStatus } from "../../ops-actions";

export default async function POPage({ params }: PageProps<"/erp/purchase-orders/[id]">) {
  await requireStaff("procurement.manage");
  const { id } = await params;
  const po = await db.purchaseOrder.findUnique({ where: { id }, include: { supplier: true, items: true, grns: true, request: true } });
  if (!po) notFound();
  const approval = await db.approvalRequest.findFirst({ where: { entityId: po.id }, orderBy: { createdAt: "desc" } });
  const open = ["APPROVED", "SENT", "PARTIAL"].includes(po.status);
  return (
    <div className="space-y-6">
      <PageHeader title={`Purchase order ${po.poNo}`} subtitle={`${po.supplier.name} · ${date(po.orderDate)}`} back={{ href: "/erp/purchase-orders", label: "Procurement" }}
        actions={<><Badge value={po.status} />
          {po.status === "APPROVED" && <form action={setPOStatus}><input type="hidden" name="id" value={po.id} /><input type="hidden" name="status" value="SENT" /><button className="btn-outline btn-sm">Mark sent to supplier</button></form>}
          {["DRAFT", "APPROVED", "SENT"].includes(po.status) && <form action={setPOStatus}><input type="hidden" name="id" value={po.id} /><input type="hidden" name="status" value="CANCELLED" /><button className="btn-danger btn-sm">Cancel PO</button></form>}</>} />
      {po.status === "DRAFT" && approval && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">Waiting for approval by <b>{approval.approverRole}</b> ({approval.status.toLowerCase()}). <Link href="/erp/approvals" className="underline">Approvals</Link></p>}
      <Section title="Details"><KV items={[["Supplier", po.supplier.name], ["GSTIN", po.supplier.gstin], ["Expected", po.expectedDate ? date(po.expectedDate) : "—"], ["From request", po.request?.prNo ?? "—"], ["Terms", po.terms], ["Created by", po.createdBy]]} /></Section>
      <Section title="Lines">
        <table className="tbl text-sm">
          <thead><tr><th>Description</th><th className="text-right">Ordered</th><th className="text-right">Received</th><th className="text-right">Rate</th><th className="text-right">Amount</th></tr></thead>
          <tbody>{po.items.map((i) => <tr key={i.id}><td>{i.description}</td><td className="text-right">{n(i.quantity)} {i.unit}</td><td className="text-right">{n(i.receivedQty)} {i.unit}</td><td className="text-right">{money(i.rate)}</td><td className="text-right">{money(i.amount)}</td></tr>)}</tbody>
          <tfoot><tr className="font-semibold"><td colSpan={4}>Total (before GST)</td><td className="text-right">{money(po.total)}</td></tr></tfoot>
        </table>
      </Section>
      {open && (
        <Section title="Receive goods (GRN)">
          <ActionForm action={createGRN} className="space-y-3">
            <input type="hidden" name="orderId" value={po.id} />
            <input name="supplierInvoiceNo" placeholder="Supplier invoice / challan no." className="input max-w-sm" />
            {po.items.map((i) => (
              <div key={i.id} className="grid items-center gap-2 sm:grid-cols-[2fr_1fr]">
                <span className="text-sm">{i.description} <span className="text-muted">(pending {Math.max(0, n(i.quantity) - n(i.receivedQty))} {i.unit})</span></span>
                <input name={`recv_${i.id}`} type="number" step="0.001" defaultValue={Math.max(0, n(i.quantity) - n(i.receivedQty)) || ""} className="input" />
              </div>
            ))}
            <Submit>Create GRN (goes to QC)</Submit>
          </ActionForm>
        </Section>
      )}
      {po.grns.length > 0 && <Section title="Goods receipts"><ul className="text-sm">{po.grns.map((g) => <li key={g.id}><Link className="font-mono text-gold-700" href={`/erp/grn/${g.id}`}>{g.grnNo}</Link> · {date(g.date)} · <Badge value={g.status} /></li>)}</ul></Section>}
    </div>
  );
}
