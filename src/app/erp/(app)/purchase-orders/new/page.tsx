import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHeader } from "@/components/ui";
import { createPurchaseOrder } from "../../ops-actions";

export const metadata = { title: "New purchase order" };

export default async function NewPO({ searchParams }: PageProps<"/erp/purchase-orders/new">) {
  const user = await requireStaff("procurement.manage");
  const sp = await searchParams;
  const [suppliers, raws, locations, pr] = await Promise.all([
    db.account.findMany({ where: { kind: { in: ["SUPPLIER", "KARIGAR"] } }, orderBy: { name: "asc" } }),
    db.rawMaterial.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.location.findMany({ where: { active: true } }),
    typeof sp.pr === "string" ? db.purchaseRequest.findUnique({ where: { id: sp.pr }, include: { items: true } }) : null,
  ]);
  const lines = pr ? pr.items : [];
  const blank = Math.max(3, 6 - lines.length);
  return (
    <div>
      <PageHeader title="New purchase order" subtitle={pr ? `From ${pr.prNo}` : "POs above the approval threshold wait for approval before goods can be received."} back={{ href: "/erp/purchase-orders", label: "Purchase orders" }} />
      <ActionForm action={createPurchaseOrder} className="card space-y-3 p-5">
        {pr && <input type="hidden" name="requestId" value={pr.id} />}
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2"><label className="field-label">Supplier</label><select name="supplierId" className="input" required><option value="">Choose…</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div><label className="field-label">Deliver to</label><select name="locationId" defaultValue={pr?.locationId ?? user.locationId ?? undefined} className="input">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
          <div><label className="field-label">Expected date</label><input name="expectedDate" type="date" className="input" /></div>
        </div>
        <div className="grid gap-2 text-xs font-semibold text-muted sm:grid-cols-[2fr_2fr_1fr_1fr_1fr]"><span>Material</span><span>Description</span><span>Qty</span><span>Unit</span><span>Rate</span></div>
        {[...lines.map((l) => ({ rawMaterialId: l.rawMaterialId ?? "", description: l.description, quantity: n(l.quantity), unit: l.unit })), ...Array.from({ length: blank }, () => ({ rawMaterialId: "", description: "", quantity: 0, unit: "" }))].map((l, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[2fr_2fr_1fr_1fr_1fr]">
            <select name="rawMaterialId[]" defaultValue={l.rawMaterialId} className="input"><option value="">—</option>{raws.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.unit}) · ₹{n(r.rate)}</option>)}</select>
            <input name="description[]" defaultValue={l.description} className="input" />
            <input name="quantity[]" type="number" step="0.001" defaultValue={l.quantity || ""} className="input" />
            <input name="unit[]" defaultValue={l.unit} className="input" />
            <input name="rate[]" type="number" step="0.01" placeholder="default avg" className="input" />
          </div>
        ))}
        <div><label className="field-label">Terms</label><input name="terms" className="input" placeholder="Payment / delivery terms" /></div>
        <Submit>Create PO</Submit>
      </ActionForm>
    </div>
  );
}
