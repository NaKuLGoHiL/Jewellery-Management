import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { date } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, PageHeader, Section } from "@/components/ui";
import { createPurchaseRequest } from "../ops-actions";
import { EntityPicker } from "@/components/erp/autofill";
import { rawShortfalls } from "@/lib/stock-alerts";

export const metadata = { title: "Purchase requests" };

export default async function PurchaseRequests({ searchParams }: PageProps<"/erp/purchase-requests">) {
  const user = await requireStaff("procurement.manage");
  const sp = await searchParams;
  const reorder = sp.reorder === "1";
  const [prs, locations, short] = await Promise.all([
    db.purchaseRequest.findMany({ include: { items: { select: { description: true, quantity: true, unit: true } } }, orderBy: { createdAt: "desc" }, take: 50 }),
    db.location.findMany({ where: { active: true }, select: { id: true, name: true } }),
    reorder ? rawShortfalls() : [],
  ]);
  const rows = [
    ...short.map((r) => ({ id: r.id, name: r.name, description: r.name, quantity: r.short, unit: r.unit })),
    ...Array.from({ length: Math.max(2, 4 - short.length) }, () => ({ id: "", name: "", description: "", quantity: 0, unit: "" })),
  ];
  return (
    <div className="space-y-6">
      <PageHeader title="Purchase requests" subtitle="Raised by stores / production; approved per the approval matrix, then converted to purchase orders." back={{ href: "/erp/purchase-orders", label: "Purchase orders" }} />
      <Section title={reorder ? `Raise a request: ${short.length} material(s) below re-order level` : "Raise a request"}>
        {!reorder && <p className="mb-3 text-[13px] text-muted"><Link href="?reorder=1" className="underline">Fill with everything below re-order level</Link></p>}
        <ActionForm action={createPurchaseRequest} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <select name="locationId" defaultValue={user.locationId ?? undefined} className="input">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
            <input name="neededBy" type="date" className="input" />
            <input name="reason" placeholder="Reason / job reference" defaultValue={reorder ? "Below re-order level" : undefined} className="input" />
          </div>
          {rows.map((r, i) => (
            <div key={i} data-row="" data-fill-scope="" className="grid gap-2 sm:grid-cols-[2fr_2fr_1fr_1fr]">
              <EntityPicker name="rawMaterialId[]" kind="rawMaterial" showNote={false} initial={r.id ? { id: r.id, label: r.name } : null} placeholder="Material code or name" />
              <input name="description[]" placeholder="or description" defaultValue={r.description} className="input" />
              <input name="quantity[]" type="number" step="0.001" placeholder="Qty" defaultValue={r.quantity || ""} className="input" />
              <input name="unit[]" placeholder="Unit" defaultValue={r.unit} className="input" />
            </div>
          ))}
          <Submit>Submit for approval</Submit>
        </ActionForm>
      </Section>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm">
          <thead><tr><th>PR</th><th>Date</th><th>Requested by</th><th>Items</th><th>Needed by</th><th>Status</th><th /></tr></thead>
          <tbody>
            {prs.map((p) => (
              <tr key={p.id}>
                <td className="font-mono">{p.prNo}</td><td>{date(p.createdAt)}</td><td>{p.requestedBy}</td>
                <td className="text-xs">{p.items.map((i) => `${i.description} × ${n(i.quantity)} ${i.unit}`).join("; ")}</td>
                <td>{p.neededBy ? date(p.neededBy) : "—"}</td><td><Badge value={p.status} /></td>
                <td>{p.status === "APPROVED" && <Link href={`/erp/purchase-orders/new?pr=${p.id}`} className="btn-gold btn-sm">Create PO</Link>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
