import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n, r3 } from "@/lib/erp";
import { date, dateTime, money } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, KV, PageHeader, Section, Stat } from "@/components/ui";
import { jobMaterial, receiveJobGoods, setJobStatus } from "../../ops-actions";

export default async function JobPage({ params }: PageProps<"/erp/job-cards/[id]">) {
  await requireStaff("production.manage");
  const { id } = await params;
  const j = await db.jobCard.findUnique({
    where: { id },
    include: { karigar: true, location: true, design: true, salesOrder: true, product: { include: { variants: true } }, materials: { include: { rawMaterial: true }, orderBy: { createdAt: "asc" } }, receipts: { orderBy: { createdAt: "asc" } }, inwards: true },
  });
  if (!j) notFound();
  const raws = await db.rawMaterial.findMany({ where: { active: true }, include: { stock: { where: { locationId: j.locationId } } }, orderBy: [{ type: "asc" }, { name: "asc" }] });
  const issuedFine = j.materials.reduce((s, m) => s + (m.direction === "ISSUE" ? 1 : -1) * n(m.fineWeight), 0);
  const recdFine = j.receipts.reduce((s, r) => s + n(r.fineWeight), 0);
  const recdPcs = j.receipts.reduce((s, r) => s + r.pcs, 0);
  const balance = r3(issuedFine - recdFine);
  const open = !["COMPLETED", "CANCELLED", "RECEIVED"].includes(j.status);
  return (
    <div className="space-y-6">
      <PageHeader title={`Job card ${j.jobNo}`} subtitle={`${j.karigar.name} · ${j.quantity} pc ${j.purity} · ${j.location.name}`} back={{ href: "/erp/job-cards", label: "Job cards" }}
        actions={<><Badge value={j.status} />
          {j.status === "MATERIAL_ISSUED" && <form action={setJobStatus}><input type="hidden" name="id" value={j.id} /><input type="hidden" name="status" value="IN_PROCESS" /><button className="btn-outline btn-sm">Mark in process</button></form>}
          {open && <form action={setJobStatus}><input type="hidden" name="id" value={j.id} /><input type="hidden" name="status" value="CANCELLED" /><button className="btn-danger btn-sm">Cancel</button></form>}</>} />
      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Fine issued (net)" value={`${issuedFine.toFixed(3)} g`} />
        <Stat label="Fine received" value={`${recdFine.toFixed(3)} g`} />
        <Stat label="Balance with karigar" value={`${balance.toFixed(3)} g`} />
        <Stat label="Pieces received" value={`${recdPcs} / ${j.quantity}`} />
      </div>
      <Section title="Details">
        <KV items={[["Sales order", j.salesOrder ? <Link className="text-gold-700 underline" href={`/erp/sales-orders/${j.salesOrder.id}`}>{j.salesOrder.orderNo}</Link> : "Stock"], ["Design", j.design ? <Link className="text-gold-700 underline" href={`/erp/designs/${j.design.id}`}>{j.design.designCode}</Link> : "—"], ["Product", j.product?.name], ["Touch", `${n(j.touch)}%`], ["Target net / pc", `${n(j.targetNetWt)} g`], ["Target dia / pc", `${n(j.targetDiaCts)} ct`], ["Allowed loss", `${n(j.allowedLossPct)}% (${r3((issuedFine * n(j.allowedLossPct)) / 100)} g)`], ["Labour", `${money(j.labourRate)} / g`], ["Due", j.dueDate ? date(j.dueDate) : "—"], ["Priority", j.priority], ["Instructions", j.instructions], ["Created by", j.createdBy]]} />
      </Section>
      {open && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Section title="Issue / return material">
            <ActionForm action={jobMaterial} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="jobCardId" value={j.id} />
              <select name="rawMaterialId" className="input sm:col-span-2" required><option value="">Material…</option>{raws.map((r) => <option key={r.id} value={r.id}>{r.name} · in stock {n(r.stock[0]?.quantity).toFixed(3)} {r.unit}</option>)}</select>
              <select name="direction" className="input"><option value="ISSUE">Issue to karigar</option><option value="RETURN">Return from karigar</option></select>
              <input name="qty" type="number" step="0.001" placeholder="Qty (g / ct / pcs)" className="input" required />
              <div className="sm:col-span-2"><Submit>Post issue voucher</Submit></div>
            </ActionForm>
          </Section>
          <Section title="Receive finished goods">
            <ActionForm action={receiveJobGoods} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="jobCardId" value={j.id} />
              {j.product && j.product.variants.length > 1 && <select name="variantId" className="input sm:col-span-2">{j.product.variants.map((v) => <option key={v.id} value={v.id}>{v.sku} {v.size}</option>)}</select>}
              <input name="pcs" type="number" min={1} max={j.quantity - recdPcs} defaultValue={j.quantity - recdPcs} placeholder="Pieces" className="input" />
              <input name="grossWeight" type="number" step="0.001" placeholder="Gross wt (total g)" className="input" required />
              <input name="netWeight" type="number" step="0.001" placeholder="Net wt (total g)" className="input" />
              <input name="diamondCts" type="number" step="0.001" placeholder="Diamond ct (total)" className="input" />
              <div className="sm:col-span-2"><Submit className="btn-gold">Receive &amp; send to HO inward</Submit></div>
            </ActionForm>
          </Section>
        </div>
      )}
      <Section title="Material ledger">
        <table className="tbl text-sm"><thead><tr><th>When</th><th>Material</th><th>Direction</th><th className="text-right">Qty</th><th className="text-right">Fine</th><th>Voucher</th></tr></thead>
          <tbody>{j.materials.map((m) => <tr key={m.id}><td>{dateTime(m.createdAt)}</td><td>{m.rawMaterial.name}</td><td>{m.direction}</td><td className="text-right">{n(m.quantity).toFixed(3)} {m.rawMaterial.unit}</td><td className="text-right">{n(m.fineWeight).toFixed(3)}</td><td>{m.voucherId && <Link className="text-gold-700 underline" href={`/erp/vouchers/${m.voucherId}`}>view</Link>}</td></tr>)}</tbody>
        </table>
      </Section>
      <Section title="Receipts">
        <table className="tbl text-sm"><thead><tr><th>When</th><th className="text-right">Pcs</th><th className="text-right">Gross</th><th className="text-right">Net</th><th className="text-right">Dia</th><th className="text-right">Fine</th><th className="text-right">Loss</th><th className="text-right">Labour</th><th>Voucher</th></tr></thead>
          <tbody>{j.receipts.map((r) => <tr key={r.id}><td>{dateTime(r.createdAt)}</td><td className="text-right">{r.pcs}</td><td className="text-right">{n(r.grossWeight).toFixed(3)}</td><td className="text-right">{n(r.netWeight).toFixed(3)}</td><td className="text-right">{n(r.diamondCts).toFixed(3)}</td><td className="text-right">{n(r.fineWeight).toFixed(3)}</td><td className="text-right text-red-700">{n(r.lossWeight) ? n(r.lossWeight).toFixed(3) : ""}</td><td className="text-right">{money(r.labourAmount)}</td><td>{r.voucherId && <Link className="text-gold-700 underline" href={`/erp/vouchers/${r.voucherId}`}>view</Link>}</td></tr>)}</tbody>
        </table>
        {j.inwards.length > 0 && <p className="mt-3 text-sm">HO inward: {j.inwards.map((i) => <Link key={i.id} href={`/erp/inward/${i.id}`} className="mr-2 font-mono text-gold-700 underline">{i.inwardNo}</Link>)}</p>}
      </Section>
    </div>
  );
}
