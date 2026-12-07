"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { lookupTag, saveVoucher } from "@/app/erp/(app)/voucher-actions";
import { prefillAction, searchAction } from "@/app/erp/(app)/lookup-actions";
import { EntityPicker } from "@/components/erp/autofill";
import type { Option } from "@/lib/lookups";
import {
  FINANCE_TYPES,
  TAXED_TYPES,
  calcLine,
  emptyLine,
  voucherTotals,
  type FinanceLine,
  type ItemLine,
  type Settlement,
  type VoucherInput,
} from "@/lib/voucher-calc";

export type Opt = { id: string; name: string; kind?: string; stateCode?: string | null; tcsPct?: number; extra?: string };
/** The picked party: drives GST type (state), TCS and the discount hint. */
export type PartyInfo = { id: string; label: string; stateCode?: string | null; tcsPct?: number; discountPct?: number };
export type VoucherEditorProps = {
  type: string;
  title: string;
  series: string[];
  accounts: Opt[];
  cashBank: Opt[];
  locations: Opt[];
  defaultLocationId?: string | null;
  rawMaterials: Opt[];
  variants: Opt[]; // extra = purity
  rates: Record<string, number>; // "18K" → rate / g
  companyState: string;
  initial?: Partial<VoucherInput>;
  initialParty?: PartyInfo | null;
};

const PURPOSES: Record<string, { value: string; label: string }[]> = {
  ISSUE: [
    { value: "JOB_WORK", label: "Metal / material to karigar (job work)" },
    { value: "APPROVAL", label: "On approval to customer / dealer (consignment sent)" },
    { value: "BRANCH", label: "GST branch issue / transfer" },
    { value: "CONSIGNMENT", label: "Return consignment to supplier" },
  ],
  RECEIVE: [
    { value: "JOB_WORK", label: "From karigar (metal return / labour)" },
    { value: "APPROVAL", label: "Approval goods returned" },
    { value: "CONSIGNMENT", label: "Consignment received from supplier" },
    { value: "BRANCH", label: "Branch transfer received" },
  ],
};

const MODES = ["CASH", "CARD", "UPI", "BANK", "CHEQUE", "OLD_GOLD"];
/** Counter vouchers default to "Save & new" so the next bill starts straight away. */
const QUICK_TYPES = ["SALE", "PURCHASE", "RECEIPT", "PAYMENT", "EXPENSE"];
const remembered = (k: string) => (typeof window === "undefined" ? null : window.localStorage.getItem(k));
const num = (v: string) => (v === "" ? 0 : Number(v));
const fmt = (v: number, d = 2) => v.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });

export function VoucherEditor(p: VoucherEditorProps) {
  const router = useRouter();
  const finance = FINANCE_TYPES.includes(p.type);
  const taxed = TAXED_TYPES.includes(p.type);
  const hasSettle = ["SALE", "SALE_RETURN", "PURCHASE", "PURCHASE_RETURN"].includes(p.type);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [party, setParty] = useState<PartyInfo | null>(p.initialParty ?? null);
  const [saved, setSaved] = useState<{ id: string; number?: string } | null>(null);
  const [gen, setGen] = useState(0); // bumps on "Save & new" to reset uncontrolled inputs
  const [found, setFound] = useState<{ digits: string; opt: Option | null } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const focusTag = useRef<number | null>(null);
  const seriesKey = `erp:series:${p.type}`;
  const modeKey = `erp:mode:${p.type}`;
  const blank = (keep: Partial<VoucherInput> = {}): VoucherInput => ({
    type: p.type,
    purpose: p.initial?.purpose ?? PURPOSES[p.type]?.[0]?.value ?? "GENERAL",
    series: p.series[0],
    date: new Date().toISOString().slice(0, 10),
    locationId: p.defaultLocationId ?? p.locations[0]?.id ?? null,
    toLocationId: null,
    accountId: null,
    cashAccountId: p.cashBank[0]?.id ?? null,
    discount: 0,
    items: [emptyLine()],
    lines: [{ side: p.type === "RECEIPT" ? "Cr" : "Dr", accountId: "", amount: 0 }],
    settlements: hasSettle ? [{ mode: "CASH", amount: 0 }] : [],
    ...keep,
  });
  const [h, setH] = useState<VoucherInput>(() => blank(p.initial));
  const set = (patch: Partial<VoucherInput>) => setH((s) => ({ ...s, ...patch }));
  const interState = !!party?.stateCode && party.stateCode !== p.companyState;

  // Remember the series and the usual payment mode per voucher type (restored after mount to keep SSR identical).
  useEffect(() => {
    const ser = remembered(seriesKey);
    const mode = remembered(modeKey);
    if (!ser && !mode) return;
    // Restoring from localStorage (an external store) after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setH((s) => ({
      ...s,
      ...(ser && p.series.includes(ser) && !p.initial?.series && { series: ser }),
      ...(mode && MODES.includes(mode) && s.settlements.length === 1 && { settlements: [{ ...s.settlements[0], mode }] }),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Walk-in customer: if the typed mobile already belongs to an account, offer to bill that account.
  const phoneDigits = (h.partyPhone ?? "").replace(/\D/g, "");
  useEffect(() => {
    if (h.accountId || phoneDigits.length !== 10) return;
    let live = true;
    searchAction("customer", phoneDigits).then((r) => live && setFound({ digits: phoneDigits, opt: r[0] ?? null }));
    return () => {
      live = false;
    };
  }, [phoneDigits, h.accountId]);
  const mobileMatch = !h.accountId && found?.digits === phoneDigits ? found.opt : null;

  function pickParty(o: Option | null, r: { fields: Record<string, unknown> } | null) {
    const f = r?.fields ?? {};
    setParty(o ? { id: o.id, label: o.label, stateCode: (f.stateCode as string) ?? null, tcsPct: Number(f.tcsPct ?? 0), discountPct: Number(f.discountPct ?? 0) } : null);
    setH((s) => ({
      ...s,
      accountId: o?.id ?? null,
      ...(o && typeof f.dueDate === "string" && !s.dueDate && { dueDate: f.dueDate }),
    }));
  }
  const t = useMemo(
    () => voucherTotals(h.items, h.discount ?? 0, taxed ? 3 : 0, interState, p.type === "SALE" ? party?.tcsPct ?? 0 : 0),
    [h.items, h.discount, taxed, interState, p.type, party?.tcsPct],
  );
  const total = taxed ? t.total : t.taxable;
  const settled = h.settlements.reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const drTotal = h.lines.filter((l) => l.side === "Dr").reduce((s, l) => s + (Number(l.amount) || 0), 0);
  const crTotal = h.lines.filter((l) => l.side === "Cr").reduce((s, l) => s + (Number(l.amount) || 0), 0);
  const usesRaw = ["PURCHASE", "PURCHASE_RETURN", "ISSUE", "RECEIVE", "STOCK_JOURNAL"].includes(p.type);
  const usesSku = p.type === "PURCHASE" || (p.type === "RECEIVE" && h.purpose === "CONSIGNMENT");
  const showTo = p.type === "STOCK_TRANSFER" || (p.type === "ISSUE" && h.purpose === "BRANCH");

  // Counter bills start at the tag cell: scan first, add the customer afterwards if needed.
  useEffect(() => {
    if (["SALE", "SALE_RETURN", "QUOTATION"].includes(p.type) && !p.initial?.items?.length) {
      root.current?.querySelector<HTMLInputElement>("input[data-tag]")?.focus({ preventScroll: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (focusTag.current === null) return;
    const idx = focusTag.current;
    const el = root.current?.querySelectorAll<HTMLInputElement>("input[data-tag]")[idx];
    focusTag.current = null;
    el?.focus({ preventScroll: idx === 0 }); // first line after "Save & new": keep the saved banner in view
  }, [h.items]);

  function setLine(i: number, patch: Partial<ItemLine>) {
    setH((s) => {
      const items = s.items.slice();
      const next = { ...items[i], ...patch };
      if ("grossWeight" in patch || "lessWeight" in patch) next.netWeight = Math.max(0, +(next.grossWeight - next.lessWeight).toFixed(3));
      if ("purity" in patch && next.purity && p.rates[next.purity] && !next.metalRate) next.metalRate = p.rates[next.purity];
      items[i] = next;
      if (i === items.length - 1 && (next.itemId || next.description || next.rawMaterialId || next.variantId)) items.push(emptyLine());
      return { ...s, items };
    });
  }

  async function scan(i: number, tag: string) {
    if (!tag.trim()) return;
    const res = await lookupTag(tag);
    if (res.error || !res.line) return setError(res.error ?? "Not found");
    setError(res.status && res.status !== "IN_STOCK" ? `Note: ${res.line.tagNumber} is ${res.status.replace("_", " ").toLowerCase()} at ${res.location}.` : null);
    setLine(i, res.line);
    // Ready for the next scan: focus the tag cell of the following line once it has rendered.
    focusTag.current = i + 1;
  }

  function submit(after: "new" | "view" | "print") {
    setError(null);
    start(async () => {
      const res = await saveVoucher({ ...h, items: h.items.filter((l) => l.itemId || l.variantId || l.rawMaterialId || l.description) });
      if (res.error || !res.id) return setError(res.error ?? "Could not save.");
      if (h.series) window.localStorage.setItem(seriesKey, h.series);
      if (h.settlements[0]?.mode) window.localStorage.setItem(modeKey, h.settlements[0].mode);
      if (after === "view") return router.push(`/erp/vouchers/${res.id}?saved=1`);
      if (after === "print") window.open(`/erp/print/${res.id}`, "_blank");
      // Save & new: keep series, date, site, purpose and rate-fixed; clear party, lines and payments.
      setSaved({ id: res.id, number: res.number });
      setParty(null);
      setH((s) =>
        blank({
          series: s.series,
          date: s.date,
          locationId: s.locationId,
          purpose: s.purpose,
          rateFixed: s.rateFixed,
          cashAccountId: s.cashAccountId,
          settlements: hasSettle ? [{ mode: s.settlements[0]?.mode ?? "CASH", amount: 0 }] : [],
        }),
      );
      setGen((g) => g + 1);
      focusTag.current = 0;
      window.scrollTo({ top: 0 });
    });
  }
  const quick = QUICK_TYPES.includes(p.type);

  return (
    <div ref={root} className="space-y-4" data-entry="">
      {saved && (
        <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          <span>Saved <b className="font-mono">{saved.number ?? ""}</b>. Ready for the next {p.title.toLowerCase()}.</span>
          <Link href={`/erp/vouchers/${saved.id}`} className="underline">View</Link>
          <a href={`/erp/print/${saved.id}`} target="_blank" rel="noreferrer" className="underline">Print</a>
        </p>
      )}
      {/* Header */}
      <div className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Series">
          <select className="input" value={h.series} onChange={(e) => { set({ series: e.target.value }); window.localStorage.setItem(seriesKey, e.target.value); }}>
            {p.series.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Date">
          <input type="date" className="input" value={h.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        {!finance && (
          <Field label="Stock site">
            <select className="input" value={h.locationId ?? ""} onChange={(e) => set({ locationId: e.target.value })}>
              {p.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </Field>
        )}
        {PURPOSES[p.type] && (
          <Field label="Purpose" wide>
            <select className="input" value={h.purpose} onChange={(e) => set({ purpose: e.target.value })}>
              {PURPOSES[p.type].map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
        )}
        {showTo && (
          <Field label="To site">
            <select className="input" value={h.toLocationId ?? ""} onChange={(e) => set({ toLocationId: e.target.value })}>
              <option value="">Choose…</option>
              {p.locations.filter((l) => l.id !== h.locationId).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </Field>
        )}
        {!finance && p.type !== "STOCK_TRANSFER" && p.type !== "STOCK_JOURNAL" && !(p.type === "ISSUE" && h.purpose === "BRANCH") && (
          <Field label={["PURCHASE", "PURCHASE_RETURN"].includes(p.type) ? "Supplier" : ["ISSUE", "RECEIVE"].includes(p.type) ? "Party / karigar" : "Customer account"} wide>
            <EntityPicker
              key={`party-${gen}-${party?.id ?? ""}`}
              name="accountId"
              kind={["SALE", "SALE_RETURN", "QUOTATION"].includes(p.type) ? "customer" : ["PURCHASE", "PURCHASE_RETURN"].includes(p.type) ? "supplier" : "party"}
              quickCreate={["SALE", "SALE_RETURN", "QUOTATION"].includes(p.type) ? "CUSTOMER" : ["PURCHASE", "PURCHASE_RETURN"].includes(p.type) ? "SUPPLIER" : undefined}
              initial={party ? { id: party.id, label: party.label } : null}
              placeholder={["SALE", "SALE_RETURN", "QUOTATION"].includes(p.type) ? "Name, mobile or GSTIN. Leave blank for walk-in" : "Name, code, mobile or GSTIN"}
              fill={false}
              onPick={pickParty}
            />
          </Field>
        )}
        {["SALE", "QUOTATION", "SALE_RETURN"].includes(p.type) && !h.accountId && (
          <>
            <Field label="Walk-in name"><input className="input" value={h.partyName ?? ""} onChange={(e) => set({ partyName: e.target.value })} /></Field>
            <Field label="Mobile">
              <input className="input" inputMode="numeric" value={h.partyPhone ?? ""} onChange={(e) => set({ partyPhone: e.target.value })} />
              {mobileMatch && (
                <button
                  type="button"
                  className="mt-1 text-left text-[12.5px] text-[var(--erp-primary-strong)] underline"
                  onClick={async () => {
                    const r = await prefillAction("account", mobileMatch.id);
                    pickParty(mobileMatch, r);
                  }}
                >
                  Existing customer: {mobileMatch.label}. Bill to this account
                </button>
              )}
            </Field>
          </>
        )}
        {["PURCHASE", "PURCHASE_RETURN"].includes(p.type) && (
          <>
            <Field label="Supplier bill no."><input className="input" value={h.billNo ?? ""} onChange={(e) => set({ billNo: e.target.value })} /></Field>
            <Field label="Bill date"><input type="date" className="input" value={h.billDate ?? ""} onChange={(e) => set({ billDate: e.target.value })} /></Field>
          </>
        )}
        {(p.type === "ISSUE" || p.type === "SALE" || p.type === "PURCHASE") && (
          <Field label={p.type === "ISSUE" ? "Return due" : "Payment due"}><input type="date" className="input" value={h.dueDate ?? ""} onChange={(e) => set({ dueDate: e.target.value })} /></Field>
        )}
        {["RECEIPT", "PAYMENT", "CONTRA", "EXPENSE"].includes(p.type) && (
          <>
            <Field label={p.type === "RECEIPT" ? "Received into" : "Paid from"}>
              <select className="input" value={h.cashAccountId ?? ""} onChange={(e) => set({ cashAccountId: e.target.value })}>
                {p.cashBank.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
            <Field label="Cheque / UTR no."><input className="input" value={h.chequeNo ?? ""} onChange={(e) => set({ chequeNo: e.target.value })} /></Field>
            <Field label="Cheque date"><input type="date" className="input" value={h.chequeDate ?? ""} onChange={(e) => set({ chequeDate: e.target.value })} /></Field>
            <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={!!h.pdc} onChange={(e) => set({ pdc: e.target.checked })} /> Post-dated cheque (PDC)</label>
          </>
        )}
        {["SALE", "QUOTATION"].includes(p.type) && (
          <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={!!h.rateFixed} onChange={(e) => set({ rateFixed: e.target.checked })} /> Rate fixed</label>
        )}
      </div>

      {/* Lines */}
      {finance ? (
        <div className="card overflow-x-auto">
          <table className="tbl min-w-[720px]">
            <thead>
              <tr><th className="w-20">Type</th><th>Account</th><th className="w-40 text-right">Dr</th><th className="w-40 text-right">Cr</th><th>Narration</th><th /></tr>
            </thead>
            <tbody>
              {h.lines.map((l, i) => (
                <tr key={i}>
                  <td>
                    <select className="input py-1" value={l.side} onChange={(e) => updFin(i, { side: e.target.value as FinanceLine["side"] })}>
                      <option>Dr</option><option>Cr</option>
                    </select>
                  </td>
                  <td>
                    <select className="input py-1" value={l.accountId} onChange={(e) => updFin(i, { accountId: e.target.value })}>
                      <option value="">Choose account…</option>
                      {p.accounts.concat(p.cashBank).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </td>
                  <td>{l.side === "Dr" && <input className="input py-1 text-right" type="number" step="0.01" value={l.amount || ""} onChange={(e) => updFin(i, { amount: num(e.target.value) })} />}</td>
                  <td>{l.side === "Cr" && <input className="input py-1 text-right" type="number" step="0.01" value={l.amount || ""} onChange={(e) => updFin(i, { amount: num(e.target.value) })} />}</td>
                  <td><input className="input py-1" value={l.narration ?? ""} onChange={(e) => updFin(i, { narration: e.target.value })} /></td>
                  <td><button type="button" className="text-xs text-red-600" onClick={() => set({ lines: h.lines.filter((_, j) => j !== i) })}>✕</button></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td colSpan={2}><button type="button" className="btn-outline btn-sm" onClick={() => set({ lines: [...h.lines, { side: h.lines.at(-1)?.side ?? "Dr", accountId: "", amount: 0 }] })}>+ Line</button></td>
                <td className="text-right">{fmt(drTotal)}</td>
                <td className="text-right">{fmt(crTotal)}</td>
                <td colSpan={2} className="text-xs text-muted">
                  {["RECEIPT", "PAYMENT", "CONTRA", "EXPENSE"].includes(p.type)
                    ? `Balancing ${fmt(Math.abs(drTotal - crTotal))} posts to the cash / bank account.`
                    : Math.abs(drTotal - crTotal) > 0.009 ? <span className="text-red-600">Difference {fmt(drTotal - crTotal)}</span> : "Balanced ✓"}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="tbl min-w-[1500px] text-xs [&_input]:px-1.5 [&_input]:py-1 [&_select]:py-1">
            <thead>
              <tr>
                <th className="w-28">Tag no.</th>
                {(usesRaw || usesSku) && <th className="w-44">Raw material / SKU</th>}
                <th className="w-48">Description</th><th className="w-16">Purity</th><th className="w-12">Pc</th>
                <th className="w-20">Gr.Wt</th><th className="w-16">Less</th><th className="w-20">Net.Wt</th>
                <th className="w-14">Tunch</th><th className="w-14">Wstg%</th><th className="w-20">Fine</th>
                <th className="w-16">Dia ct</th><th className="w-20">Dia rate</th><th className="w-20">Stn val</th>
                <th className="w-20">Rate/g</th><th className="w-16">Lbr</th><th className="w-16">On</th>
                <th className="w-16">Other</th><th className="w-16">Disc</th><th className="w-24 text-right">Amount</th><th />
              </tr>
            </thead>
            <tbody>
              {h.items.map((l, i) => {
                const c = calcLine(l);
                return (
                  <tr key={`${gen}-${i}`}>
                    <td>
                      <input
                        className="input font-mono uppercase"
                        data-tag=""
                        defaultValue={l.tagNumber ?? ""}
                        placeholder="Scan"
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); scan(i, e.currentTarget.value); } }}
                        onBlur={(e) => e.currentTarget.value && e.currentTarget.value !== l.tagNumber && scan(i, e.currentTarget.value)}
                      />
                    </td>
                    {(usesRaw || usesSku) && (
                      <td>
                        <select
                          className="input"
                          value={l.variantId ? `v:${l.variantId}` : l.rawMaterialId ? `r:${l.rawMaterialId}` : ""}
                          onChange={(e) => {
                            const [k, id] = e.target.value.split(":");
                            const o = (k === "v" ? p.variants : p.rawMaterials).find((x) => x.id === id);
                            setLine(i, k === "v"
                              ? { variantId: id, rawMaterialId: null, description: o?.name ?? "", purity: o?.extra ?? l.purity }
                              : k === "r" ? { rawMaterialId: id, variantId: null, description: o?.name ?? "", purity: o?.extra ?? l.purity } : { variantId: null, rawMaterialId: null });
                            // Purchases: bring in the last rate paid for this material.
                            if (k === "r" && ["PURCHASE", "PURCHASE_RETURN"].includes(p.type) && !l.metalRate) {
                              prefillAction("rawMaterial", id).then((r) => {
                                const rate = Number(r?.fields.rate ?? 0);
                                if (rate) setLine(i, { metalRate: rate });
                              });
                            }
                          }}
                        >
                          <option value="">—</option>
                          {usesSku && <optgroup label="Finished SKU (creates tags)">{p.variants.map((v) => <option key={v.id} value={`v:${v.id}`}>{v.name}</option>)}</optgroup>}
                          {usesRaw && <optgroup label="Raw material">{p.rawMaterials.map((r) => <option key={r.id} value={`r:${r.id}`}>{r.name}</option>)}</optgroup>}
                        </select>
                      </td>
                    )}
                    <td><input className="input" value={l.description} onChange={(e) => setLine(i, { description: e.target.value })} /></td>
                    <td><input className="input" value={l.purity ?? ""} onChange={(e) => setLine(i, { purity: e.target.value })} /></td>
                    <N v={l.pcs} on={(v) => setLine(i, { pcs: v })} step="1" />
                    <N v={l.grossWeight} on={(v) => setLine(i, { grossWeight: v })} />
                    <N v={l.lessWeight} on={(v) => setLine(i, { lessWeight: v })} />
                    <N v={l.netWeight} on={(v) => setLine(i, { netWeight: v })} />
                    <N v={l.touch} on={(v) => setLine(i, { touch: v })} step="0.01" />
                    <N v={l.wastage} on={(v) => setLine(i, { wastage: v })} step="0.01" />
                    <td className="text-right tabular-nums">{fmt(c.fineWeight, 3)}</td>
                    <N v={l.diamondCts} on={(v) => setLine(i, { diamondCts: v })} />
                    <N v={l.diamondRate} on={(v) => setLine(i, { diamondRate: v })} step="1" />
                    <N v={l.stoneValue} on={(v) => setLine(i, { stoneValue: v })} step="1" />
                    <N v={l.metalRate} on={(v) => setLine(i, { metalRate: v })} step="1" />
                    <N v={l.labourRate} on={(v) => setLine(i, { labourRate: v })} step="0.01" />
                    <td>
                      <select className="input" value={l.labourOn} onChange={(e) => setLine(i, { labourOn: e.target.value as ItemLine["labourOn"] })}>
                        <option value="WT">Wt</option><option value="PC">Pc</option><option value="PCT">%</option><option value="FIX">Fix</option>
                      </select>
                    </td>
                    <N v={l.otherCharges} on={(v) => setLine(i, { otherCharges: v })} step="1" />
                    <N v={l.discount} on={(v) => setLine(i, { discount: v })} step="1" />
                    <td className="text-right font-medium tabular-nums">{fmt(c.amount)}</td>
                    <td>
                      {p.type === "STOCK_JOURNAL" ? (
                        <select className="input" value={l.direction ?? "IN"} onChange={(e) => setLine(i, { direction: e.target.value as "IN" | "OUT" })}><option>IN</option><option>OUT</option></select>
                      ) : (
                        h.items.length > 1 && <button type="button" className="text-red-600" onClick={() => set({ items: h.items.filter((_, j) => j !== i) })}>✕</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Footer: narration, totals, settlements */}
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Field label="Narration">
            <textarea className="input min-h-20" value={h.narration ?? ""} onChange={(e) => set({ narration: e.target.value })} />
          </Field>
          {hasSettle && (
            <div className="card p-4">
              <p className="field-label">{["SALE", "PURCHASE_RETURN"].includes(p.type) ? "Received against this bill" : "Paid against this bill"}</p>
              {h.settlements.map((s, i) => (
                <div key={i} className="mb-2 grid grid-cols-[120px_1fr_1fr_auto] gap-2">
                  <select className="input" value={s.mode} onChange={(e) => { updSet(i, { mode: e.target.value }); if (i === 0) window.localStorage.setItem(modeKey, e.target.value); }}>
                    {MODES.map((m) => <option key={m}>{m}</option>)}
                  </select>
                  <input className="input text-right" type="number" placeholder="Amount" value={s.amount || ""} onChange={(e) => updSet(i, { amount: num(e.target.value) })} />
                  <input className="input" placeholder="Ref / card / UTR" value={s.reference ?? ""} onChange={(e) => updSet(i, { reference: e.target.value })} />
                  <button type="button" className="text-red-600" onClick={() => set({ settlements: h.settlements.filter((_, j) => j !== i) })}>✕</button>
                </div>
              ))}
              <div className="flex gap-2">
                <button type="button" className="btn-outline btn-sm" onClick={() => set({ settlements: [...h.settlements, { mode: "CARD", amount: 0 }] })}>+ Payment</button>
                <button type="button" className="btn-outline btn-sm" onClick={() => set({ settlements: [{ mode: h.settlements[0]?.mode ?? "CASH", amount: total }] })}>Full amount</button>
              </div>
            </div>
          )}
        </div>

        {!finance && (
          <div className="card space-y-1.5 p-4 text-sm">
            <Row k="Gross / net wt" v={`${fmt(h.items.reduce((s, l) => s + l.grossWeight, 0), 3)} / ${fmt(h.items.reduce((s, l) => s + calcLine(l).netWeight, 0), 3)} g`} />
            <Row k="Fine wt" v={`${fmt(h.items.reduce((s, l) => s + calcLine(l).fineWeight, 0), 3)} g`} />
            <Row k="Diamond" v={`${fmt(h.items.reduce((s, l) => s + l.diamondCts, 0), 3)} ct`} />
            <hr className="border-line" />
            <Row k="Subtotal" v={fmt(t.subtotal)} />
            <div className="flex items-center justify-between">
              <span className="text-muted">Discount</span>
              <input className="input w-28 py-1 text-right" type="number" value={h.discount || ""} onChange={(e) => set({ discount: num(e.target.value) })} />
            </div>
            {!!party?.discountPct && t.subtotal > 0 && (
              <button type="button" className="w-full text-right text-[12.5px] text-[var(--erp-primary-strong)] underline" onClick={() => set({ discount: Math.round((t.subtotal * party.discountPct!) / 100) })}>
                Apply {party.label}&apos;s {party.discountPct}% discount
              </button>
            )}
            {taxed && (
              <>
                <Row k="Taxable" v={fmt(t.taxable)} />
                {interState ? <Row k="IGST 3%" v={fmt(t.igst)} /> : (<><Row k="CGST 1.5%" v={fmt(t.cgst)} /><Row k="SGST 1.5%" v={fmt(t.sgst)} /></>)}
                {t.tcs > 0 && <Row k="TCS" v={fmt(t.tcs)} />}
                <Row k="Round off" v={fmt(t.roundOff)} />
              </>
            )}
            <div className="flex justify-between border-t border-line pt-2 text-lg font-semibold"><span>Bill total</span><span>₹{fmt(total)}</span></div>
            {hasSettle && (
              <>
                <Row k="Settled" v={fmt(settled)} />
                <Row k="Balance" v={fmt(total - settled)} strong />
              </>
            )}
          </div>
        )}
      </div>

      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {quick ? (
          <>
            <button type="button" disabled={pending} className="btn-primary" data-hotkey-save="" onClick={() => submit("new")}>{pending ? "Saving…" : "Save & new"}</button>
            {!finance && <button type="button" disabled={pending} className="btn-outline" onClick={() => submit("print")}>Save & print</button>}
            <button type="button" disabled={pending} className="btn-outline" onClick={() => submit("view")}>Save & view</button>
          </>
        ) : (
          <button type="button" disabled={pending} className="btn-primary" data-hotkey-save="" onClick={() => submit("view")}>{pending ? "Saving…" : `Save ${p.title}`}</button>
        )}
        <button type="button" className="btn-outline" onClick={() => router.back()}>Cancel</button>
        <span className="text-[12px] text-muted">Ctrl+Enter saves</span>
      </div>
    </div>
  );

  function updFin(i: number, patch: Partial<FinanceLine>) {
    setH((s) => {
      const lines = s.lines.slice();
      lines[i] = { ...lines[i], ...patch };
      return { ...s, lines };
    });
  }
  function updSet(i: number, patch: Partial<Settlement>) {
    setH((s) => {
      const settlements = s.settlements.slice();
      settlements[i] = { ...settlements[i], ...patch };
      return { ...s, settlements };
    });
  }
}

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className="field-label">{label}</span>
      {children}
    </label>
  );
}
function N({ v, on, step = "0.001" }: { v: number; on: (v: number) => void; step?: string }) {
  return (
    <td>
      <input className="input text-right tabular-nums" type="number" step={step} value={v || ""} onChange={(e) => on(num(e.target.value))} />
    </td>
  );
}
function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "font-semibold" : ""}`}>
      <span className="text-muted">{k}</span>
      <span className="tabular-nums">{v}</span>
    </div>
  );
}
