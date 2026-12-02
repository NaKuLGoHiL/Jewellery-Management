import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHeader } from "@/components/ui";
import { createJobCard } from "../../ops-actions";

export const metadata = { title: "New job card" };

export default async function NewJob({ searchParams }: PageProps<"/erp/job-cards/new">) {
  const user = await requireStaff("production.manage");
  const sp = await searchParams;
  const [karigars, products, designs, orders, locations] = await Promise.all([
    db.account.findMany({ where: { kind: "KARIGAR", active: true }, orderBy: { name: "asc" } }),
    db.product.findMany({ where: { status: "ACTIVE" }, include: { variants: { take: 1 } }, orderBy: { name: "asc" } }),
    db.design.findMany({ where: { status: "APPROVED" }, orderBy: { designCode: "asc" } }),
    db.salesOrder.findMany({ where: { status: { in: ["CONFIRMED", "IN_PRODUCTION"] } }, include: { account: true, items: true }, orderBy: { orderNo: "desc" } }),
    db.location.findMany({ where: { active: true } }),
  ]);
  const order = orders.find((o) => o.id === sp.order);
  const item = order?.items[0];
  const hq = locations.find((l) => l.type === "WAREHOUSE") ?? locations[0];
  return (
    <div>
      <PageHeader title="New job card" subtitle={order ? `For order ${order.orderNo} · ${order.account.name}` : "Manufacturing instruction issued to a karigar / vendor."} back={{ href: "/erp/job-cards", label: "Job cards" }} />
      <ActionForm action={createJobCard} className="card grid gap-4 p-5 sm:grid-cols-3">
        <div><label className="field-label">Karigar / vendor</label><select name="karigarId" className="input" required><option value="">Choose…</option>{karigars.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select></div>
        <div><label className="field-label">Sales order</label><select name="salesOrderId" defaultValue={order?.id ?? ""} className="input"><option value="">Stock (no order)</option>{orders.map((o) => <option key={o.id} value={o.id}>{o.orderNo} · {o.account.name}</option>)}</select></div>
        <div><label className="field-label">Site</label><select name="locationId" defaultValue={hq?.id ?? user.locationId ?? undefined} className="input">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
        <div><label className="field-label">Product (SKU to tag into)</label><select name="productId" defaultValue={item?.productId ?? ""} className="input"><option value="">—</option>{products.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name} ({p.purity})</option>)}</select></div>
        <div><label className="field-label">Design</label><select name="designId" defaultValue={item?.designId ?? ""} className="input"><option value="">—</option>{designs.map((d) => <option key={d.id} value={d.id}>{d.designCode} · {d.name}</option>)}</select></div>
        <div><label className="field-label">Quantity (pcs)</label><input name="quantity" type="number" min={1} defaultValue={item?.pcs ?? 1} className="input" required /></div>
        <div><label className="field-label">Purity</label><select name="purity" defaultValue={item?.purity ?? "18K"} className="input">{["22K", "18K", "14K", "925", "950"].map((p) => <option key={p}>{p}</option>)}</select></div>
        <div><label className="field-label">Touch % (blank = standard)</label><input name="touch" type="number" step="0.01" className="input" /></div>
        <div><label className="field-label">Target net wt / pc (g)</label><input name="targetNetWt" type="number" step="0.001" defaultValue={item ? n(item.netWeight) : ""} className="input" /></div>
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
