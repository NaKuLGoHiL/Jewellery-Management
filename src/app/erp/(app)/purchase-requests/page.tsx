import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { date } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, PageHeader, Section } from "@/components/ui";
import { createPurchaseRequest } from "../ops-actions";

export const metadata = { title: "Purchase requests" };

export default async function PurchaseRequests() {
  const user = await requireStaff("procurement.manage");
  const [prs, raws, locations] = await Promise.all([
    db.purchaseRequest.findMany({ include: { items: { include: { rawMaterial: true } } }, orderBy: { createdAt: "desc" } }),
    db.rawMaterial.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.location.findMany({ where: { active: true } }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title="Purchase requests" subtitle="Raised by stores / production; approved per the approval matrix, then converted to purchase orders." back={{ href: "/erp/purchase-orders", label: "Purchase orders" }} />
      <Section title="Raise a request">
        <ActionForm action={createPurchaseRequest} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <select name="locationId" defaultValue={user.locationId ?? undefined} className="input">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
            <input name="neededBy" type="date" className="input" />
            <input name="reason" placeholder="Reason / job reference" className="input" />
          </div>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[2fr_2fr_1fr_1fr]">
              <select name="rawMaterialId[]" className="input"><option value="">Material…</option>{raws.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.unit})</option>)}</select>
              <input name="description[]" placeholder="or description" className="input" />
              <input name="quantity[]" type="number" step="0.001" placeholder="Qty" className="input" />
              <input name="unit[]" placeholder="Unit" className="input" />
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
