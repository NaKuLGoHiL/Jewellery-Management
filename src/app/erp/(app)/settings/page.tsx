import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { company, n, VOUCHER_LABEL } from "@/lib/erp";
import { money } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHeader, Section } from "@/components/ui";
import { deleteStoneRate, saveApprovalRule, saveCompany, saveSeries, saveStoneRate } from "../settings-actions";

export const metadata = { title: "Settings" };
const d10 = (v: Date | null) => v?.toISOString().slice(0, 10) ?? "";
const KINDS = ["PURCHASE_REQUEST", "PURCHASE_ORDER", "REFUND", "DISCOUNT", "JOURNAL", "STOCK_ADJUSTMENT", "SALE_RETURN"];

/** Maintain → Company Detail · Utilities → Freeze Date / Voucher Setup · Dia/Stone Setup · approval matrix. */
export default async function Settings() {
  await requireStaff("settings.manage");
  const [co, series, stones, rules, roles] = await Promise.all([company(), db.voucherSeries.findMany({ orderBy: [{ type: "asc" }, { name: "asc" }] }), db.stoneRate.findMany({ orderBy: [{ stoneType: "asc" }, { quality: "asc" }, { sizeFrom: "asc" }] }), db.approvalRule.findMany({ orderBy: [{ kind: "asc" }, { minAmount: "asc" }] }), db.role.findMany({ orderBy: { name: "asc" } })]);
  return (
    <div className="space-y-8">
      <PageHeader title="Settings" subtitle="Company detail, financial year & freeze date, voucher numbering, exchange policy, diamond / stone rate chart and approval matrix." />
      <Section title="Company detail & policy">
        <ActionForm action={saveCompany} className="grid gap-3 sm:grid-cols-4">
          {([["name", "Trade name", co.name], ["legalName", "Legal name", co.legalName], ["gstin", "GSTIN", co.gstin], ["pan", "PAN", co.pan], ["stateName", "State", co.stateName], ["stateCode", "State code", co.stateCode], ["phone", "Phone", co.phone], ["email", "Email", co.email]] as const).map(([k, l, v]) => <label key={k} className="text-xs"><span className="field-label">{l}</span><input name={k} defaultValue={v ?? ""} className="input" /></label>)}
          <label className="text-xs sm:col-span-2"><span className="field-label">Address</span><input name="address" defaultValue={co.address ?? ""} className="input" /></label>
          <label className="text-xs"><span className="field-label">Financial year starts</span><input name="fyStart" type="date" defaultValue={d10(co.fyStart)} className="input" /></label>
          <label className="text-xs"><span className="field-label">Freeze date (no edits on/before)</span><input name="freezeDate" type="date" defaultValue={d10(co.freezeDate)} className="input" /></label>
          <label className="text-xs sm:col-span-4"><span className="field-label">Invoice declaration</span><input name="declaration" defaultValue={co.declaration ?? ""} className="input" /></label>
          {([["exchangeGoldPct", "Exchange · gold %", co.exchangeGoldPct], ["exchangeDiamondPct", "Exchange · diamond %", co.exchangeDiamondPct], ["buybackGoldPct", "Buyback · gold %", co.buybackGoldPct], ["buybackDiamondPct", "Buyback · diamond %", co.buybackDiamondPct], ["repairGstPct", "Repair GST %", co.repairGstPct]] as const).map(([k, l, v]) => <label key={k} className="text-xs"><span className="field-label">{l}</span><input name={k} type="number" step="0.01" defaultValue={n(v)} className="input" /></label>)}
          <div className="flex items-end"><Submit>Save</Submit></div>
        </ActionForm>
      </Section>
      <Section title="Voucher series">
        <table className="tbl text-sm"><thead><tr><th>Voucher</th><th>Series</th><th>Prefix</th><th>Next no.</th><th>Active</th><th /></tr></thead>
          <tbody>
            {series.map((s) => (
              <tr key={s.id}><td colSpan={6} className="p-0">
                <ActionForm action={saveSeries} className="grid grid-cols-[1.2fr_1.5fr_1fr_.7fr_.5fr_.6fr] items-center gap-2 px-3 py-1.5">
                  <input type="hidden" name="id" value={s.id} /><input type="hidden" name="type" value={s.type} />
                  <span>{VOUCHER_LABEL[s.type]}</span>
                  <input name="name" defaultValue={s.name} className="input h-8" />
                  <input name="prefix" defaultValue={s.prefix} className="input h-8 font-mono" />
                  <input name="nextNo" type="number" defaultValue={s.nextNo} className="input h-8" />
                  <input name="active" type="checkbox" defaultChecked={s.active} />
                  <Submit className="btn-outline btn-sm">Save</Submit>
                </ActionForm>
              </td></tr>
            ))}
          </tbody>
        </table>
        <ActionForm action={saveSeries} className="mt-3 grid gap-2 sm:grid-cols-5">
          <select name="type" className="input">{Object.entries(VOUCHER_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <input name="name" placeholder="Series name (GST BRANCH ISSUE)" className="input" />
          <input name="prefix" placeholder="Prefix (MF26-27-)" className="input font-mono" />
          <input name="nextNo" type="number" defaultValue={1} className="input" />
          <Submit>Add series</Submit>
        </ActionForm>
      </Section>
      <Section title="Dia / stone setup (rate chart)">
        <table className="tbl text-sm"><thead><tr><th>Type</th><th>Shape</th><th>Quality</th><th className="text-right">Size (ct/pc)</th><th className="text-right">Cost / ct</th><th className="text-right">Sale / ct</th><th /></tr></thead>
          <tbody>{stones.map((s) => <tr key={s.id}><td>{s.stoneType.toLowerCase()}</td><td>{s.shape}</td><td>{s.quality}</td><td className="text-right">{n(s.sizeFrom)} – {n(s.sizeTo)}</td><td className="text-right">{money(s.costPerCarat)}</td><td className="text-right">{money(s.salePerCarat)}</td><td><form action={deleteStoneRate}><input type="hidden" name="id" value={s.id} /><button className="text-xs text-red-700 underline">remove</button></form></td></tr>)}</tbody>
        </table>
        <ActionForm action={saveStoneRate} className="mt-3 grid gap-2 sm:grid-cols-8">
          <select name="stoneType" className="input"><option>DIAMOND</option><option>GEMSTONE</option></select>
          <input name="shape" placeholder="Round" className="input" />
          <input name="quality" placeholder="EF-VVS" className="input" />
          <input name="sizeFrom" type="number" step="0.0001" placeholder="From" className="input" />
          <input name="sizeTo" type="number" step="0.0001" placeholder="To" className="input" />
          <input name="costPerCarat" type="number" placeholder="Cost/ct" className="input" />
          <input name="salePerCarat" type="number" placeholder="Sale/ct" className="input" />
          <Submit>Add</Submit>
        </ActionForm>
      </Section>
      <Section title="Approval matrix">
        <table className="tbl text-sm"><thead><tr><th>Kind</th><th className="text-right">From amount</th><th>Approver role</th><th>Description</th><th>Active</th><th /></tr></thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id}><td colSpan={6} className="p-0">
                <ActionForm action={saveApprovalRule} className="grid grid-cols-[1.2fr_.8fr_1fr_2fr_.4fr_.6fr] items-center gap-2 px-3 py-1.5">
                  <input type="hidden" name="id" value={r.id} />
                  <select name="kind" defaultValue={r.kind} className="input h-8">{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
                  <input name="minAmount" type="number" defaultValue={n(r.minAmount)} className="input h-8" />
                  <select name="approverRole" defaultValue={r.approverRole} className="input h-8">{roles.map((x) => <option key={x.id}>{x.name}</option>)}</select>
                  <input name="description" defaultValue={r.description ?? ""} className="input h-8" />
                  <input name="active" type="checkbox" defaultChecked={r.active} />
                  <Submit className="btn-outline btn-sm">Save</Submit>
                </ActionForm>
              </td></tr>
            ))}
          </tbody>
        </table>
        <ActionForm action={saveApprovalRule} className="mt-3 grid gap-2 sm:grid-cols-5">
          <select name="kind" className="input">{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
          <input name="minAmount" type="number" placeholder="From ₹ (or discount ₹)" className="input" />
          <select name="approverRole" className="input">{roles.map((x) => <option key={x.id}>{x.name}</option>)}</select>
          <input name="description" placeholder="Description" className="input" />
          <Submit>Add rule</Submit>
        </ActionForm>
      </Section>
    </div>
  );
}
