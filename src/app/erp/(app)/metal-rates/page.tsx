import { db } from "@/lib/db";
import { can, requireStaff } from "@/lib/auth";
import { dateTime, label, money } from "@/lib/format";
import { PageHeader, Section } from "@/components/ui";
import { ActionForm, Submit } from "@/components/action-form";
import { addMetalRate } from "../product-actions";

export const metadata = { title: "Metal Rates" };

export default async function MetalRatesPage() {
  const me = await requireStaff("products.view");
  const history = await db.metalRate.findMany({ orderBy: { effectiveFrom: "desc" }, take: 100 });
  const current = new Map<string, (typeof history)[number]>();
  for (const r of history) {
    const k = `${r.metalType}|${r.purity}`;
    if (!current.has(k)) current.set(k, r);
  }

  return (
    <>
      <PageHeader
        title="Metal Rates"
        subtitle="Prices on the website and in stores are recalculated from the latest rate per metal and purity."
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[...current.values()].map((r) => (
          <div key={r.id} className="card p-4">
            <p className="text-xs font-medium tracking-wide text-muted uppercase">{label(r.metalType)} {r.purity}</p>
            <p className="mt-1 text-2xl font-semibold">{money(r.ratePerGram)}<span className="text-sm font-normal text-muted">/g</span></p>
            <p className="text-xs text-muted">since {dateTime(r.effectiveFrom)}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Section title="Rate history">
          <table className="tbl">
            <thead><tr><th>Effective</th><th>Metal</th><th>Purity</th><th className="text-right">Rate / g</th></tr></thead>
            <tbody>
              {history.map((r) => (
                <tr key={r.id}>
                  <td>{dateTime(r.effectiveFrom)}</td>
                  <td>{label(r.metalType)}</td>
                  <td>{r.purity}</td>
                  <td className="text-right">{money(r.ratePerGram)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
        {can(me, "pricing.manage") && (
          <Section title="Publish new rate">
            <ActionForm action={addMetalRate} className="space-y-3">
              <div>
                <label className="field-label">Metal</label>
                <select name="metalType" className="input">
                  <option value="GOLD">Gold</option>
                  <option value="SILVER">Silver</option>
                  <option value="PLATINUM">Platinum</option>
                </select>
              </div>
              <div>
                <label className="field-label">Purity</label>
                <input name="purity" list="purities" className="input" required />
                <datalist id="purities">
                  {["24K", "22K", "18K", "14K", "925", "950"].map((p) => <option key={p} value={p} />)}
                </datalist>
              </div>
              <div>
                <label className="field-label">Rate per gram (₹)</label>
                <input name="ratePerGram" type="number" step="0.01" min="0" className="input" required />
              </div>
              <Submit>Publish rate</Submit>
            </ActionForm>
          </Section>
        )}
      </div>
    </>
  );
}
