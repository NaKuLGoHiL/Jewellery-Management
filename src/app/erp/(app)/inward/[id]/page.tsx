import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { dateTime } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, KV, PageHeader, Section } from "@/components/ui";
import { inwardStep } from "../../ops-actions";

const STAGES = ["QC", "HALLMARKING", "CERTIFICATION", "TAGGING", "COMPLETED"];

export default async function InwardPage({ params }: PageProps<"/erp/inward/[id]">) {
  await requireStaff("inward.manage");
  const { id } = await params;
  const inw = await db.inward.findUnique({ where: { id }, include: { location: true, jobCard: true, items: { include: { variant: { include: { product: true } }, inventoryItem: true } } } });
  if (!inw) notFound();
  const [supplier, locations] = await Promise.all([inw.supplierId ? db.account.findUnique({ where: { id: inw.supplierId } }) : null, db.location.findMany({ where: { active: true } })]);
  const passed = inw.items.filter((i) => i.qcStatus === "PASS");
  const stageIdx = STAGES.indexOf(inw.stage);
  return (
    <div className="space-y-6">
      <PageHeader title={`Inward ${inw.inwardNo}`} subtitle={`${inw.source.replace("_", " ").toLowerCase()} · ${inw.items.length} pc · ${inw.location.name}`} back={{ href: "/erp/inward", label: "HO inward" }} actions={<Badge value={inw.stage} />} />
      <ol className="flex flex-wrap gap-2 text-xs">
        {STAGES.map((s, i) => <li key={s} className={`rounded-full px-3 py-1 ${i < stageIdx ? "bg-emerald-50 text-emerald-700" : i === stageIdx ? "bg-gold-100 font-semibold text-gold-800" : "bg-stone-100 text-stone-500"}`}>{i + 1}. {s.toLowerCase()}</li>)}
      </ol>
      <Section title="Details"><KV items={[["Source", inw.source], ["Supplier / karigar", supplier?.name], ["Job card", inw.jobCard ? <Link className="text-gold-700 underline" href={`/erp/job-cards/${inw.jobCard.id}`}>{inw.jobCard.jobNo}</Link> : "—"], ["Created", `${dateTime(inw.createdAt)} by ${inw.createdBy}`], ["Notes", inw.notes]]} /></Section>

      {inw.stage === "QC" && (
        <Section title="Step 1 · Quality check">
          <ActionForm action={inwardStep} className="space-y-2">
            <input type="hidden" name="id" value={inw.id} /><input type="hidden" name="step" value="QC" />
            {inw.items.map((i, k) => (
              <div key={i.id} className="grid items-center gap-2 sm:grid-cols-[1.5fr_1fr_1fr_2fr]">
                <span className="text-sm">#{k + 1} {i.variant.sku} · {n(i.grossWeight)} g</span>
                <select name={`qc_${i.id}`} className="input"><option>PASS</option><option>FAIL</option></select>
                <input name={`gw_${i.id}`} type="number" step="0.001" defaultValue={n(i.grossWeight)} className="input" aria-label="Verified gross weight" />
                <input name={`rm_${i.id}`} placeholder="Remarks (finish, stone setting, purity test)" className="input" />
              </div>
            ))}
            <Submit>Save QC</Submit>
          </ActionForm>
        </Section>
      )}
      {inw.stage === "HALLMARKING" && (
        <Section title="Step 2 · Hallmarking (BIS HUID)">
          <ActionForm action={inwardStep} className="space-y-2">
            <input type="hidden" name="id" value={inw.id} /><input type="hidden" name="step" value="HALLMARKING" />
            <input name="centre" placeholder="Assaying & hallmarking centre" className="input max-w-md" />
            {passed.map((i, k) => <div key={i.id} className="grid items-center gap-2 sm:grid-cols-[2fr_1fr]"><span className="text-sm">#{k + 1} {i.variant.product.name} ({i.variant.product.purity})</span><input name={`huid_${i.id}`} maxLength={6} placeholder="HUID (6 chars)" className="input font-mono uppercase" /></div>)}
            <Submit>Save &amp; continue</Submit>
          </ActionForm>
        </Section>
      )}
      {inw.stage === "CERTIFICATION" && (
        <Section title="Step 3 · Diamond / gem certification">
          <ActionForm action={inwardStep} className="space-y-2">
            <input type="hidden" name="id" value={inw.id} /><input type="hidden" name="step" value="CERTIFICATION" />
            <select name="lab" className="input max-w-xs"><option value="">Lab (if certified)</option><option>IGI</option><option>GIA</option><option>SGL</option><option>HRD</option></select>
            {passed.map((i, k) => <div key={i.id} className="grid items-center gap-2 sm:grid-cols-[2fr_1fr]"><span className="text-sm">#{k + 1} {i.variant.sku} · {n(i.diamondCts)} ct</span><input name={`cert_${i.id}`} placeholder="Certificate no. (optional)" className="input" /></div>)}
            <Submit>Save &amp; continue</Submit>
          </ActionForm>
        </Section>
      )}
      {inw.stage === "TAGGING" && (
        <Section title="Step 4 · Tagging into stock">
          <ActionForm action={inwardStep} className="space-y-2">
            <input type="hidden" name="id" value={inw.id} /><input type="hidden" name="step" value="TAGGING" />
            <select name="locationId" defaultValue={inw.locationId} className="input max-w-xs">{locations.map((l) => <option key={l.id} value={l.id}>Tag into {l.name}</option>)}</select>
            {passed.map((i, k) => (
              <div key={i.id} className="grid items-center gap-2 sm:grid-cols-[2fr_1fr_1fr]">
                <span className="text-sm">#{k + 1} {i.variant.sku} · {n(i.grossWeight)} g {i.huid && <span className="font-mono text-xs">HUID {i.huid}</span>}</span>
                <input name={`cost_${i.id}`} type="number" step="0.01" defaultValue={i.costPrice ? n(i.costPrice) : ""} placeholder="Cost" className="input" />
                <input name={`mrp_${i.id}`} type="number" step="0.01" placeholder="MRP (optional)" className="input" />
              </div>
            ))}
            <Submit className="btn-gold">Generate tags</Submit>
          </ActionForm>
        </Section>
      )}
      <Section title="Pieces">
        <table className="tbl text-sm"><thead><tr><th>#</th><th>SKU</th><th className="text-right">Gross</th><th className="text-right">Net</th><th className="text-right">Dia</th><th>QC</th><th>HUID</th><th>Cert</th><th>Tag</th></tr></thead>
          <tbody>{inw.items.map((i, k) => <tr key={i.id}><td>{k + 1}</td><td>{i.variant.sku}</td><td className="text-right">{n(i.grossWeight).toFixed(3)}</td><td className="text-right">{n(i.netWeight).toFixed(3)}</td><td className="text-right">{n(i.diamondCts).toFixed(3)}</td><td><Badge value={i.qcStatus} />{i.qcRemarks && <span className="ml-1 text-xs text-muted">{i.qcRemarks}</span>}</td><td className="font-mono text-xs">{i.huid}</td><td className="text-xs">{[i.certLab, i.certificateNo].filter(Boolean).join(" ")}</td><td>{i.inventoryItem && <Link className="font-mono text-gold-700" href={`/erp/tag-query?tag=${i.inventoryItem.tagNumber}`}>{i.inventoryItem.tagNumber}</Link>}</td></tr>)}</tbody>
        </table>
      </Section>
    </div>
  );
}
