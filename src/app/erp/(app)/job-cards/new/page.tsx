import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHeader } from "@/components/ui";
import { AutoFill, EntityPicker } from "@/components/erp/autofill";
import { createJobCard } from "../../ops-actions";

export const metadata = { title: "New job card" };

export default async function NewJob({ searchParams }: PageProps<"/erp/job-cards/new">) {
  const user = await requireStaff("production.manage");
  const sp = await searchParams;
  const [order, locations] = await Promise.all([
    typeof sp.order === "string"
      ? db.salesOrder.findUnique({ where: { id: sp.order }, include: { account: { select: { name: true } }, items: { orderBy: { id: "asc" }, take: 1 } } })
      : null,
    db.location.findMany({ where: { active: true }, select: { id: true, name: true, type: true } }),
  ]);
  const item = order?.items[0];
  const [product, design] = await Promise.all([
    item?.productId ? db.product.findUnique({ where: { id: item.productId }, select: { id: true, code: true, name: true } }) : null,
    item?.designId ? db.design.findUnique({ where: { id: item.designId }, select: { id: true, designCode: true, name: true } }) : null,
  ]);
  const hq = locations.find((l) => l.type === "WAREHOUSE") ?? locations[0];
  return (
    <div>
      <PageHeader title="New job card" subtitle={order ? `For order ${order.orderNo} · ${order.account.name}` : "Manufacturing instruction issued to a karigar / vendor."} back={{ href: "/erp/job-cards", label: "Job cards" }} />
      <ActionForm action={createJobCard} className="card grid gap-4 p-5 sm:grid-cols-3">
        <div>
          <label className="field-label">Sales order line</label>
          <EntityPicker name="salesOrderLineId" kind="salesOrderLine" autoFocus={!order} initial={item && order ? { id: item.id, label: `${order.orderNo} · ${item.description}` } : null} placeholder="Order no. or customer. Blank = for stock" />
          <input type="hidden" name="salesOrderId" defaultValue={order?.id ?? ""} />
        </div>
        <div>
          <label className="field-label">Karigar / vendor</label>
          <EntityPicker name="karigarId" kind="karigar" quickCreate="KARIGAR" required autoFocus={!!order} fill={false} placeholder="Name or mobile" />
          <AutoFill watch="karigarId" kind="karigar" ctx={["purity"]} note />
        </div>
        <div><label className="field-label">Site</label><select name="locationId" defaultValue={hq?.id ?? user.locationId ?? undefined} className="input">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
        <div><label className="field-label">Product (SKU to tag into)</label><EntityPicker name="productId" kind="product" initial={product ? { id: product.id, label: `${product.code} · ${product.name}` } : null} placeholder="Code or name" /></div>
        <div><label className="field-label">Design</label><EntityPicker name="designId" kind="design" showNote={false} initial={design ? { id: design.id, label: `${design.designCode} · ${design.name}` } : null} placeholder="Design code or name" /></div>
        <div><label className="field-label">Quantity (pcs)</label><input name="quantity" type="number" min={1} defaultValue={item?.pcs ?? 1} className="input" required /></div>
        <div><label className="field-label">Purity</label><select name="purity" defaultValue={item?.purity ?? "18K"} className="input">{["22K", "18K", "14K", "925", "950"].map((p) => <option key={p}>{p}</option>)}</select></div>
        <div><label className="field-label">Touch % (blank = standard)</label><input name="touch" type="number" step="0.01" className="input" /></div>
        <div><label className="field-label">Target net wt / pc (g)</label><input name="targetNetWt" type="number" step="0.001" defaultValue={item ? +(n(item.netWeight) / Math.max(1, item.pcs)).toFixed(3) : ""} className="input" /></div>
        <div><label className="field-label">Target diamond / pc (ct)</label><input name="targetDiaCts" type="number" step="0.001" defaultValue={item && item.pcs ? n(item.diamondCts) / item.pcs : ""} className="input" /></div>
        <div><label className="field-label">Allowed loss %</label><input name="allowedLossPct" type="number" step="0.01" defaultValue={2} className="input" /></div>
        <div><label className="field-label">Labour ₹ / g</label><input name="labourRate" type="number" step="0.01" defaultValue={450} className="input" /></div>
        <div><label className="field-label">Due date</label><input name="dueDate" type="date" defaultValue={order?.deliveryDate?.toISOString().slice(0, 10)} className="input" /></div>
        <div><label className="field-label">Priority</label><select name="priority" className="input"><option>NORMAL</option><option>HIGH</option><option>URGENT</option></select></div>
        <div className="sm:col-span-3"><label className="field-label">Instructions</label><textarea name="instructions" rows={2} defaultValue={item?.remarks ?? ""} className="input" /></div>
        <div className="sm:col-span-3"><Submit>Create job card</Submit></div>
      </ActionForm>
    </div>
  );
}
