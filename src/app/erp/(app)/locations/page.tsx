import Link from "next/link";
import { db } from "@/lib/db";
import { can, requireStaff } from "@/lib/auth";
import { grams, label } from "@/lib/format";
import { PageHeader, Section } from "@/components/ui";
import { ActionForm, Submit } from "@/components/action-form";
import { createLocation } from "../inventory-actions";

export const metadata = { title: "Locations" };

export default async function LocationsPage() {
  const me = await requireStaff("inventory.view");
  const [locations, stock] = await Promise.all([
    db.location.findMany({ orderBy: [{ type: "asc" }, { name: "asc" }], include: { _count: { select: { users: true } } } }),
    db.inventoryItem.groupBy({ by: ["locationId"], where: { status: "IN_STOCK" }, _count: true, _sum: { netWeight: true } }),
  ]);
  const s = new Map(stock.map((x) => [x.locationId, x]));

  return (
    <>
      <PageHeader title="Locations" subtitle="Head office, warehouses and retail stores." />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Code</th><th>Name</th><th>Type</th><th>Staff</th><th className="text-right">Pieces in stock</th><th className="text-right">Metal weight</th></tr></thead>
            <tbody>
              {locations.map((l) => (
                <tr key={l.id}>
                  <td className="font-mono">{l.code}</td>
                  <td>
                    <Link href={`/erp/inventory?location=${l.id}`} className="font-medium hover:text-gold-700">{l.name}</Link>
                    {l.address && <p className="text-xs text-muted">{l.address}</p>}
                  </td>
                  <td>{label(l.type)}</td>
                  <td>{l._count.users}</td>
                  <td className="text-right">{s.get(l.id)?._count ?? 0}</td>
                  <td className="text-right">{grams(s.get(l.id)?._sum.netWeight ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {can(me, "locations.manage") && (
          <Section title="Add location">
            <ActionForm action={createLocation} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div><label className="field-label">Code</label><input name="code" className="input" required /></div>
                <div>
                  <label className="field-label">Type</label>
                  <select name="type" className="input">
                    <option value="STORE">Store</option>
                    <option value="WAREHOUSE">Warehouse</option>
                    <option value="HEAD_OFFICE">Head office</option>
                  </select>
                </div>
              </div>
              <div><label className="field-label">Name</label><input name="name" className="input" required /></div>
              <div><label className="field-label">Address</label><input name="address" className="input" /></div>
              <Submit>Add location</Submit>
            </ActionForm>
          </Section>
        )}
      </div>
    </>
  );
}
