import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { company, n } from "@/lib/erp";
import { date } from "@/lib/format";
import { PrintButton } from "../../[id]/print-button";

const f = (v: Date | null) => (v ? date(v) : "");

function Cell({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="border border-stone-400 px-2 py-1"><div className="text-[9px] uppercase text-stone-500">{k}</div><div className="min-h-4 font-medium">{v}</div></div>;
}

export default async function PrintDesignSheet({ params }: PageProps<"/erp/print/design/[id]">) {
  await requireStaff("designs.view");
  const { id } = await params;
  const [d, co] = await Promise.all([db.design.findUnique({ where: { id }, include: { category: true, collection: true, designer: true, stones: true, revisions: { orderBy: { version: "desc" }, take: 1 } } }), company()]);
  if (!d) notFound();
  const img = d.revisions[0]?.renderUrl ?? d.revisions[0]?.imageUrl;
  const stones = (kind: string) => d.stones.filter((s) => s.kind === kind);
  return (
    <div className="mx-auto max-w-[210mm] bg-white p-6 text-[11px] text-black print:p-0">
      <div className="mb-3 flex items-center justify-between print:hidden"><span className="text-sm text-stone-500">A4 · design information sheet</span><PrintButton /></div>
      <div className="border-2 border-black">
        <div className="flex items-center justify-between border-b-2 border-black px-3 py-2"><b className="text-base">{co.name}</b><b className="text-base tracking-wide">PRODUCT DESIGN INFORMATION SHEET</b><span className="font-mono">{d.designCode}</span></div>
        <div className="grid grid-cols-5">
          <Cell k="Design no." v={d.designCode} /><Cell k="Customer" v={d.clientName} /><Cell k="Project" v={d.projectName} /><Cell k="Vertical" v={d.vertical} /><Cell k="Ref no." v={d.referenceNo} />
          <Cell k="CAD issue" v={f(d.cadIssueDate)} /><Cell k="RPT trial" v={f(d.rptTrialDate)} /><Cell k="CAD finish" v={f(d.cadFinishDate)} /><Cell k="Sample" v={f(d.sampleDate)} /><Cell k="Style no." v={d.styleNo} />
        </div>
        <div className="grid grid-cols-[1fr_1.2fr]">
          <div className="grid aspect-square place-items-center border border-stone-400">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {img ? <img src={img} alt={d.name} className="max-h-full max-w-full object-contain" /> : <span className="text-stone-400">Sketch / render</span>}
          </div>
          <div>
            {["APPROX", "CAD"].map((k) => (
              <table key={k} className="w-full border-collapse">
                <thead><tr><th colSpan={5} className="border border-stone-400 bg-stone-100 py-1">{k === "APPROX" ? "Design detail (approx.)" : "CAD detail"}</th></tr><tr className="text-[9px]"><th className="border border-stone-400">Stone</th><th className="border border-stone-400">MM size</th><th className="border border-stone-400">Pointer</th><th className="border border-stone-400">No. of stones</th><th className="border border-stone-400">Cts</th></tr></thead>
                <tbody>{[...stones(k), ...Array.from({ length: Math.max(0, 4 - stones(k).length) }, () => null)].map((s, i) => <tr key={i} className="h-5"><td className="border border-stone-400 px-1">{s?.stoneType}{s?.shape ? ` (${s.shape})` : ""}</td><td className="border border-stone-400 text-center">{s?.mmSize ? n(s.mmSize) : ""}</td><td className="border border-stone-400 text-center">{s?.pointer ? n(s.pointer) : ""}</td><td className="border border-stone-400 text-center">{s?.count ?? ""}</td><td className="border border-stone-400 text-center">{s ? n(s.carats).toFixed(3) : ""}</td></tr>)}</tbody>
              </table>
            ))}
            <div className="grid grid-cols-2"><Cell k="Design language" v={d.designLanguage} /><Cell k="Collection" v={d.collection?.name} /><Cell k="Setting type" v={d.settingTypes.join(", ")} /><Cell k="Gender" v={d.gender} /></div>
          </div>
        </div>
        <div className="grid grid-cols-6">
          <Cell k="Designer" v={d.designer.name} /><Cell k="Design head" v={d.designHead} /><Cell k="Merch" v={d.merchandiser} /><Cell k="Sales person" v={d.salesPerson} /><Cell k="CAD head" v={d.cadHead} /><Cell k="CAD designer" v={d.cadDesigner} />
        </div>
        <div className="grid grid-cols-4">
          <Cell k="Category" v={d.category.name} /><Cell k="Sub-category" v={d.subCategory} /><Cell k="KT" v={d.purity} /><Cell k="Complexity" v={d.complexity} />
          <Cell k="Approx dia wt" v={d.approxDiaCts ? `${n(d.approxDiaCts)} ct` : ""} /><Cell k="CAD dia wt" v={d.cadDiaCts ? `${n(d.cadDiaCts)} ct` : ""} /><Cell k="Approx gold wt" v={d.approxGoldWt ? `${n(d.approxGoldWt)} g` : ""} /><Cell k="CAD gold wt" v={d.cadGoldWt ? `${n(d.cadGoldWt)} g` : ""} />
          <Cell k="RH plating" v={d.plating ?? "No"} /><Cell k="Ring size" v={d.sizeSpec} /><Cell k="Enamel" v={d.enamel ? "Yes" : "No"} /><Cell k="RPT CAD approval required" v={d.rptApprovalReq ? "Yes" : "No"} />
        </div>
        <div className="grid grid-cols-2"><Cell k="Special remarks" v={d.specialRemarks} /><Cell k="Finding details" v={d.findingDetails} /><Cell k="Locking mechanism" v={d.lockingMechanism} /><Cell k="Linking mechanism" v={d.linkingMechanism} /></div>
      </div>
    </div>
  );
}
