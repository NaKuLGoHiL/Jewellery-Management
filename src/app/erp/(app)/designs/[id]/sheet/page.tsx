import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { n } from "@/lib/erp";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, PageHeader, Stepper } from "@/components/ui";
import { advanceDesignStage, saveDesignSheet } from "../../../design-actions";

const SETTINGS = ["Prong", "Bezel", "Pave", "Micro pave", "Channel", "Invisible", "Flush", "Bar", "Tension", "Cluster", "Halo", "Polki/Kundan"];
const STAGES = ["BRIEF", "CAD", "RPT", "FINAL_CAD", "SAMPLE", "APPROVED"];
const d10 = (v: Date | null) => v?.toISOString().slice(0, 10) ?? "";

export default async function DesignSheet({ params }: PageProps<"/erp/designs/[id]/sheet">) {
  await requireStaff("designs.view");
  const { id } = await params;
  const d = await db.design.findUnique({ where: { id }, include: { category: true, collection: true, designer: true, stones: true, revisions: { orderBy: { version: "desc" }, take: 1 } } });
  if (!d) notFound();
  const stoneRows = [...d.stones, ...Array.from({ length: Math.max(2, 6 - d.stones.length) }, () => null)];
  const img = d.revisions[0]?.renderUrl ?? d.revisions[0]?.imageUrl;
  const si = STAGES.indexOf(d.stage);
  return (
    <div className="space-y-5">
      <PageHeader title="Product design information sheet" subtitle={<span className="font-mono">{d.designCode} · {d.name}</span>} back={{ href: `/erp/designs/${d.id}`, label: d.designCode }}
        actions={<><Badge value={d.stage} />{d.stage !== "APPROVED" && <form action={advanceDesignStage}><input type="hidden" name="id" value={d.id} /><button className="btn-gold btn-sm">Move to {STAGES[si + 1]?.replace("_", " ").toLowerCase()}</button></form>}<Link href={`/erp/designs/${d.id}/sheet/print`} className="btn-outline btn-sm">Print sheet</Link></>} />
      <div className="card mb-6 p-6">
        <Stepper
          current={d.stage === "APPROVED" ? "DONE" : d.stage}
          steps={STAGES.map((s) => ({ key: s, label: s === "RPT" ? "RPT" : s.replace("_", " ").charAt(0) + s.replace("_", " ").slice(1).toLowerCase() }))}
        />
      </div>
      <ActionForm action={saveDesignSheet} className="space-y-5">
        <input type="hidden" name="id" value={d.id} />
        <fieldset className="card grid gap-3 p-5 sm:grid-cols-4">
          <legend className="px-1 text-sm font-semibold">Header</legend>
          <div><label className="field-label">Source</label><select name="source" defaultValue={d.source} className="input"><option value="IN_HOUSE">In-house</option><option value="CUSTOMER">Customer brief</option><option value="VENDOR">Vendor</option><option value="TREND">Trend research</option></select></div>
          <div><label className="field-label">Vertical</label><select name="vertical" defaultValue={d.vertical ?? ""} className="input"><option value="">—</option><option>MTO</option><option>STOCK</option><option>CUSTOM</option><option>EXPORT</option></select></div>
          <div><label className="field-label">Customer</label><input name="clientName" defaultValue={d.clientName ?? ""} className="input" /></div>
          <div><label className="field-label">Project</label><input name="projectName" defaultValue={d.projectName ?? ""} className="input" /></div>
          <div><label className="field-label">Style no.</label><input name="styleNo" defaultValue={d.styleNo ?? ""} className="input" /></div>
          <div><label className="field-label">Ref no.</label><input name="referenceNo" defaultValue={d.referenceNo ?? ""} className="input" /></div>
          <div><label className="field-label">CAD issue date</label><input name="cadIssueDate" type="date" defaultValue={d10(d.cadIssueDate)} className="input" /></div>
          <div><label className="field-label">RPT trial date</label><input name="rptTrialDate" type="date" defaultValue={d10(d.rptTrialDate)} className="input" /></div>
          <div><label className="field-label">CAD finish date</label><input name="cadFinishDate" type="date" defaultValue={d10(d.cadFinishDate)} className="input" /></div>
          <div><label className="field-label">Sample date</label><input name="sampleDate" type="date" defaultValue={d10(d.sampleDate)} className="input" /></div>
        </fieldset>
        <fieldset className="card grid gap-3 p-5 sm:grid-cols-4">
          <legend className="px-1 text-sm font-semibold">Specification</legend>
          <div><label className="field-label">Category</label><input disabled value={d.category.name} className="input" /></div>
          <div><label className="field-label">Sub-category</label><input name="subCategory" defaultValue={d.subCategory ?? ""} className="input" /></div>
          <div><label className="field-label">KT</label><select name="purity" defaultValue={d.purity ?? "18K"} className="input">{["22K", "18K", "14K", "9K", "950", "925"].map((p) => <option key={p}>{p}</option>)}</select></div>
          <div><label className="field-label">Gender</label><select name="gender" defaultValue={d.gender ?? ""} className="input"><option value="">—</option><option>Women</option><option>Men</option><option>Unisex</option><option>Kids</option></select></div>
          <div><label className="field-label">Approx gold wt (g)</label><input name="approxGoldWt" type="number" step="0.001" defaultValue={d.approxGoldWt ? n(d.approxGoldWt) : ""} className="input" /></div>
          <div><label className="field-label">CAD gold wt (g)</label><input name="cadGoldWt" type="number" step="0.001" defaultValue={d.cadGoldWt ? n(d.cadGoldWt) : ""} className="input" /></div>
          <div><label className="field-label">Approx dia wt (ct)</label><input name="approxDiaCts" type="number" step="0.001" defaultValue={d.approxDiaCts ? n(d.approxDiaCts) : ""} placeholder="auto from stones" className="input" /></div>
          <div><label className="field-label">CAD dia wt (ct)</label><input name="cadDiaCts" type="number" step="0.001" defaultValue={d.cadDiaCts ? n(d.cadDiaCts) : ""} placeholder="auto from stones" className="input" /></div>
          <div><label className="field-label">Complexity</label><select name="complexity" defaultValue={d.complexity ?? ""} className="input"><option value="">—</option><option>Simple</option><option>Generic</option><option>Complex</option></select></div>
          <div><label className="field-label">Plating</label><select name="plating" defaultValue={d.plating ?? ""} className="input"><option value="">None</option><option>RH plating</option><option>Partial RH</option><option>Black RH</option><option>Rose</option></select></div>
          <div><label className="field-label">Ring size / length</label><input name="sizeSpec" defaultValue={d.sizeSpec ?? ""} className="input" /></div>
          <div><label className="field-label">Design language</label><input name="designLanguage" defaultValue={d.designLanguage ?? ""} placeholder="Floral, geometric…" className="input" /></div>
          <div className="sm:col-span-4"><label className="field-label">Setting type</label><div className="flex flex-wrap gap-3 text-sm">{SETTINGS.map((s) => <label key={s} className="flex items-center gap-1"><input type="checkbox" name="settingTypes" value={s} defaultChecked={d.settingTypes.includes(s)} />{s}</label>)}</div></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enamel" defaultChecked={d.enamel} /> Enamel</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="rptApprovalReq" defaultChecked={d.rptApprovalReq} /> RPT / CAD approval required</label>
        </fieldset>
        <fieldset className="card p-5">
          <legend className="px-1 text-sm font-semibold">Stone detail (design approx. vs CAD)</legend>
          <div className="grid gap-2 text-xs font-semibold text-muted sm:grid-cols-7"><span>Detail</span><span>Stone</span><span>Shape</span><span>MM size</span><span>Pointer (ct/pc)</span><span>No. of stones</span><span>Cts</span></div>
          {stoneRows.map((s, i) => (
            <div key={s?.id ?? `n${i}`} className="mt-2 grid gap-2 sm:grid-cols-7">
              <select name="st_kind[]" defaultValue={s?.kind ?? "APPROX"} className="input"><option value="APPROX">Design (approx)</option><option value="CAD">CAD</option></select>
              <input name="st_type[]" defaultValue={s?.stoneType ?? ""} placeholder="Round Diamond" className="input" />
              <input name="st_shape[]" defaultValue={s?.shape ?? ""} className="input" />
              <input name="st_mm[]" type="number" step="0.01" defaultValue={s?.mmSize ? n(s.mmSize) : ""} className="input" />
              <input name="st_ptr[]" type="number" step="0.0001" defaultValue={s?.pointer ? n(s.pointer) : ""} className="input" />
              <input name="st_count[]" type="number" defaultValue={s?.count ?? ""} className="input" />
              <input name="st_cts[]" type="number" step="0.001" defaultValue={s ? n(s.carats) : ""} placeholder="auto" className="input" />
            </div>
          ))}
        </fieldset>
        <fieldset className="card grid gap-3 p-5 sm:grid-cols-3">
          <legend className="px-1 text-sm font-semibold">Team</legend>
          <div><label className="field-label">Designer</label><input disabled value={d.designer.name} className="input" /></div>
          {([["designHead", "Design head"], ["merchandiser", "Merchandiser"], ["salesPerson", "Sales person"], ["cadHead", "CAD head"], ["cadDesigner", "CAD designer"]] as const).map(([k, l]) => <div key={k}><label className="field-label">{l}</label><input name={k} defaultValue={d[k] ?? ""} className="input" /></div>)}
        </fieldset>
        <fieldset className="card grid gap-3 p-5 sm:grid-cols-2">
          <legend className="px-1 text-sm font-semibold">Remarks &amp; mechanisms</legend>
          {([["specialRemarks", "Special remarks"], ["lockingMechanism", "Locking mechanism"], ["linkingMechanism", "Linking mechanism"], ["findingDetails", "Finding details"]] as const).map(([k, l]) => <div key={k}><label className="field-label">{l}</label><textarea name={k} rows={2} defaultValue={d[k] ?? ""} className="input" /></div>)}
        </fieldset>
        <Submit>Save sheet</Submit>
      </ActionForm>
      {img && <p className="text-sm text-muted">Latest render is shown on the printed sheet.</p>}
    </div>
  );
}
