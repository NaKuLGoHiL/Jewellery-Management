import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { currentRates } from "@/lib/pricing";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHeader } from "@/components/ui";
import { createSalesOrder } from "../../sales-actions";

export const metadata = { title: "New sales order" };

export default async function NewSalesOrder({ searchParams }: PageProps<"/erp/sales-orders/new">) {
  const user = await requireStaff("salesorders.manage");
  const sp = await searchParams;
  const [customers, products, locations, cashBank, rates] = await Promise.all([
    db.account.findMany({ where: { kind: "CUSTOMER", active: true }, orderBy: { name: "asc" } }),
    db.product.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" } }),
    db.location.findMany({ where: { active: true, type: { not: "WAREHOUSE" } } }),
    db.account.findMany({ where: { kind: { in: ["CASH", "BANK"] } }, orderBy: { name: "asc" } }),
    currentRates(),
  ]);
  const type = typeof sp.type === "string" ? sp.type : "RETAIL";
  return (
    <div>
      <PageHeader title="New sales order" subtitle={`Board rate today: 22K ₹${rates.get("GOLD|22K") ?? "—"}/g · 18K ₹${rates.get("GOLD|18K") ?? "—"}/g. Book the rate to protect the customer from price movement.`} back={{ href: "/erp/sales-orders", label: "Sales orders" }} />
      <ActionForm action={createSalesOrder} className="card space-y-4 p-5">
        <div className="grid gap-3 sm:grid-cols-4">
          <div><label className="field-label">Order type</label><select name="type" defaultValue={type} className="input"><option value="RETAIL">Retail</option><option value="HNI">HNI / private client</option><option value="CORPORATE">Corporate / B2B</option></select></div>
          <div className="sm:col-span-2"><label className="field-label">Customer</label><select name="accountId" className="input" required><option value="">Choose…</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.segment ? ` · ${c.segment}` : ""}{c.mobile ? ` · ${c.mobile}` : ""}</option>)}</select></div>
          <div><label className="field-label">Store</label><select name="locationId" defaultValue={user.locationId ?? undefined} className="input">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
          <div><label className="field-label">Delivery date</label><input name="deliveryDate" type="date" className="input" /></div>
          <div><label className="field-label">Corporate PO no.</label><input name="poReference" className="input" placeholder="Required for corporate" /></div>
          <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" name="rateFixed" /> Book gold rate</label>
          <div><label className="field-label">Booked rate ₹/g</label><input name="fixedRate" type="number" step="0.01" className="input" placeholder="blank = line rate" /></div>
        </div>
        <div className="overflow-x-auto">
          <div className="grid min-w-[1000px] gap-2 text-xs font-semibold text-muted" style={{ gridTemplateColumns: "2fr 1.5fr .7fr .6fr .5fr .7fr .7fr .6fr .8fr .7fr .8fr 1.2fr" }}>
            <span>Description</span><span>Product</span><span>Purity</span><span>Size</span><span>Pcs</span><span>Gross g</span><span>Net g</span><span>Dia ct</span><span>Rate ₹/g</span><span>MC ₹/g</span><span>Dia ₹/ct</span><span>Remarks</span>
          </div>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="mt-2 grid min-w-[1000px] gap-2" style={{ gridTemplateColumns: "2fr 1.5fr .7fr .6fr .5fr .7fr .7fr .6fr .8fr .7fr .8fr 1.2fr" }}>
              <input name="description[]" className="input" placeholder={i === 0 ? "e.g. Bridal necklace set" : ""} />
              <select name="productId[]" className="input"><option value="">Custom</option>{products.map((p) => <option key={p.id} value={p.id}>{p.code} {p.name}</option>)}</select>
              <select name="purity[]" className="input">{["22K", "18K", "14K", "24K", "950"].map((p) => <option key={p}>{p}</option>)}</select>
              <input name="size[]" className="input" />
              <input name="pcs[]" type="number" min={1} defaultValue={1} className="input" />
              <input name="grossWeight[]" type="number" step="0.001" className="input" />
              <input name="netWeight[]" type="number" step="0.001" className="input" />
              <input name="diamondCts[]" type="number" step="0.001" className="input" />
              <input name="rate[]" type="number" step="0.01" className="input" placeholder="board" />
              <input name="labour[]" type="number" step="0.01" className="input" />
              <input name="diaRate[]" type="number" step="0.01" className="input" />
              <input name="remarks[]" className="input" />
            </div>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <div><label className="field-label">Advance received ₹</label><input name="advance" type="number" step="0.01" className="input" /></div>
          <div><label className="field-label">Advance into</label><select name="cashAccountId" className="input"><option value="">—</option>{cashBank.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
          <div className="sm:col-span-2"><label className="field-label">Notes</label><input name="notes" className="input" /></div>
        </div>
        <Submit>Confirm order</Submit>
      </ActionForm>
    </div>
  );
}
