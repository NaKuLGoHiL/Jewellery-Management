import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { date, money } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, KV, PageHeader, Section } from "@/components/ui";
import { bookGRNBill, qcGRN } from "../../ops-actions";

export default async function GRNPage({ params }: PageProps<"/erp/grn/[id]">) {
  await requireStaff("procurement.manage");
  const { id } = await params;
  const g = await db.goodsReceipt.findUnique({ where: { id }, include: { supplier: true, order: true, items: { include: { rawMaterial: true } } } });
  if (!g) notFound();
  return (
    <div className="space-y-6">
      <PageHeader title={`Goods receipt ${g.grnNo}`} subtitle={`${g.supplier.name} · ${date(g.date)}`} back={{ href: g.order ? `/erp/purchase-orders/${g.order.id}` : "/erp/purchase-orders", label: g.order?.poNo ?? "Procurement" }} actions={<Badge value={g.status} />} />
      <Section title="Details"><KV items={[["PO", g.order?.poNo], ["Supplier invoice", g.supplierInvoiceNo], ["Received by", g.createdBy], ["QC by", g.qcBy], ["QC notes", g.qcNotes], ["Purchase bill", g.purchaseVoucherId ? <Link className="text-gold-700 underline" href={`/erp/vouchers/${g.purchaseVoucherId}`}>View voucher</Link> : "Not booked"]]} /></Section>
      {g.status === "PENDING_QC" ? (
        <Section title="Quality check">
          <ActionForm action={qcGRN} className="space-y-3">
            <input type="hidden" name="id" value={g.id} />
            {g.items.map((i) => (
              <div key={i.id} className="grid items-center gap-2 sm:grid-cols-[2fr_1fr_1fr]">
                <span className="text-sm">{i.description}</span>
                <span className="text-sm text-muted">Received {n(i.receivedQty)} {i.rawMaterial?.unit}</span>
                <input name={`acc_${i.id}`} type="number" step="0.001" defaultValue={n(i.receivedQty)} className="input" aria-label="Accepted quantity" />
              </div>
            ))}
            <input name="qcNotes" placeholder="QC notes (purity test, count, defects)" className="input" />
            <Submit>Record QC &amp; add accepted to stock</Submit>
          </ActionForm>
        </Section>
      ) : (
        <Section title="Lines">
          <table className="tbl text-sm"><thead><tr><th>Item</th><th className="text-right">Received</th><th className="text-right">Accepted</th><th className="text-right">Rejected</th><th className="text-right">Rate</th><th className="text-right">Value</th></tr></thead>
            <tbody>{g.items.map((i) => <tr key={i.id}><td>{i.description}</td><td className="text-right">{n(i.receivedQty)}</td><td className="text-right text-emerald-700">{n(i.acceptedQty)}</td><td className="text-right text-red-700">{n(i.rejectedQty) || ""}</td><td className="text-right">{money(i.rate)}</td><td className="text-right">{money(n(i.acceptedQty) * n(i.rate))}</td></tr>)}</tbody>
          </table>
          {!g.purchaseVoucherId && g.status !== "REJECTED" && (
            <ActionForm action={bookGRNBill} className="mt-4"><input type="hidden" name="id" value={g.id} /><Submit className="btn-gold">Book supplier bill (purchase voucher)</Submit></ActionForm>
          )}
        </Section>
      )}
    </div>
  );
}
