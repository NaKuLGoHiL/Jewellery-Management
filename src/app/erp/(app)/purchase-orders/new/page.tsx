import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHeader } from "@/components/ui";
import { EntityPicker } from "@/components/erp/autofill";
import { createPurchaseOrder } from "../../ops-actions";

export const metadata = { title: "New purchase order" };

export default async function NewPO({ searchParams }: PageProps<"/erp/purchase-orders/new">) {
  const user = await requireStaff("procurement.manage");
  const sp = await searchParams;
  const [locations, pr] = await Promise.all([
    db.location.findMany({ where: { active: true }, select: { id: true, name: true } }),
    typeof sp.pr === "string" ? db.purchaseRequest.findUnique({ where: { id: sp.pr }, include: { items: { include: { rawMaterial: { select: { name: true, rate: true } } } } } }) : null,
  ]);
  const lines = pr ? pr.items : [];
  const blank = Math.max(3, 6 - lines.length);
  return (
    <div>
      <PageHeader title="New purchase order" subtitle={pr ? `From ${pr.prNo}` : "POs above the approval threshold wait for approval before goods can be received."} back={{ href: "/erp/purchase-orders", label: "Purchase orders" }} />
      <ActionForm action={createPurchaseOrder} className="card space-y-3 p-5">
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2"><label className="field-label">Supplier</label><EntityPicker name="supplierId" kind="supplier" quickCreate="SUPPLIER" required autoFocus fill={false} placeholder="Name, GSTIN or mobile" /></div>
          <div className="sm:col-span-2"><label className="field-label">Copy from purchase request</label><EntityPicker name="requestId" kind="purchaseRequest" initial={pr ? { id: pr.id, label: pr.prNo } : null} placeholder="PR no. (fills the lines below)" /></div>
          <div><label className="field-label">Deliver to</label><select name="locationId" data-remember="po-deliver-to" defaultValue={pr?.locationId ?? user.locationId ?? undefined} className="input">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
          <div><label className="field-label">Expected date</label><input name="expectedDate" type="date" className="input" /></div>
        </div>
        <div className="grid gap-2 text-xs font-semibold text-muted sm:grid-cols-[2fr_2fr_1fr_1fr_1fr]"><span>Material (fills unit and last rate)</span><span>Description</span><span>Qty</span><span>Unit</span><span>Rate</span></div>
        {[
          ...lines.map((l) => ({ rawMaterialId: l.rawMaterialId ?? "", label: l.rawMaterial?.name ?? "", description: l.description, quantity: n(l.quantity), unit: l.unit, rate: l.rawMaterial ? n(l.rawMaterial.rate) : 0 })),
          ...Array.from({ length: blank }, () => ({ rawMaterialId: "", label: "", description: "", quantity: 0, unit: "", rate: 0 })),
        ].map((l, i) => (
          <div key={i} data-row="" data-fill-scope="" className="grid gap-2 sm:grid-cols-[2fr_2fr_1fr_1fr_1fr]">
            <EntityPicker name="rawMaterialId[]" kind="rawMaterial" showNote={false} initial={l.rawMaterialId ? { id: l.rawMaterialId, label: l.label } : null} placeholder="Material code or name" />
            <input name="description[]" defaultValue={l.description} className="input" />
            <input name="quantity[]" type="number" step="0.001" defaultValue={l.quantity || ""} className="input" />
            <input name="unit[]" defaultValue={l.unit} className="input" />
            <input name="rate[]" type="number" step="0.01" defaultValue={l.rate || ""} placeholder="last rate" className="input" />
          </div>
        ))}
        <div><label className="field-label">Terms</label><input name="terms" className="input" placeholder="Payment / delivery terms" /></div>
        <Submit>Create PO</Submit>
      </ActionForm>
    </div>
  );
}
