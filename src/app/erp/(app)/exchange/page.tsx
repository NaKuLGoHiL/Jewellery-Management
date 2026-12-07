import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { company, n } from "@/lib/erp";
import { date, money } from "@/lib/format";
import { currentRates } from "@/lib/pricing";
import { ActionForm, Submit } from "@/components/action-form";
import { EntityPicker, LookupInput } from "@/components/erp/autofill";
import { BhavBanner } from "@/components/erp/bhav-banner";
import { Badge, PageHeader, Section } from "@/components/ui";
import { createExchange, markExchangeAdjusted, payExchange } from "../sales-actions";

export const metadata = { title: "Lifetime exchange" };

export default async function ExchangePage({ searchParams }: PageProps<"/erp/exchange">) {
  const user = await requireStaff("exchange.manage");
  const sp = await searchParams;
  const [list, cashBank, locations, co, rates] = await Promise.all([
    db.exchange.findMany({ include: { account: { select: { name: true } }, voucher: { select: { id: true, number: true } } }, orderBy: { createdAt: "desc" }, take: 50 }),
    db.account.findMany({ where: { kind: { in: ["CASH", "BANK"] }, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.location.findMany({ where: { active: true, type: { not: "WAREHOUSE" } }, select: { id: true, name: true } }),
    company(),
    currentRates(),
  ]);
  const done = list.find((e) => e.id === sp.done);
  return (
    <div className="space-y-6">
      <PageHeader title="Lifetime exchange & buyback" subtitle="Own jewellery verified by tag; value = fine gold × today's 24K rate × policy %, plus diamonds × policy %. Customer is credited via journal (Dr Old gold / Cr customer)." />
      <BhavBanner />
      <div className="grid gap-3 text-sm sm:grid-cols-3">
        <div className="card p-4"><b>Exchange (own)</b><br />Gold {n(co.exchangeGoldPct)}% · Diamond {n(co.exchangeDiamondPct)}%</div>
        <div className="card p-4"><b>Buyback (own)</b><br />Gold {n(co.buybackGoldPct)}% · Diamond {n(co.buybackDiamondPct)}%</div>
        <div className="card p-4"><b>Outside gold</b><br />Touch tested · rate 24K ₹{rates.get("GOLD|24K") ?? "—"}/g · <Link href="/erp/settings" className="text-gold-700 underline">policy</Link></div>
      </div>
      {done && <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{done.exchangeNo}: {done.account.name} credited <b>{money(done.finalValue)}</b> ({n(done.fineWeight)} g fine). {done.kind === "OWN_EXCHANGE" ? <>Bill the new purchase on the same customer; the credit offsets it. <Link href="/erp/vouchers/new?type=SALE" className="underline">New sale</Link></> : "Pay out below or adjust against a sale."}</p>}
      <Section title="Value an exchange">
        <ActionForm action={createExchange} className="grid gap-3 sm:grid-cols-4">
          <select name="kind" className="input"><option value="OWN_EXCHANGE">Own jewellery · exchange</option><option value="OWN_BUYBACK">Own jewellery · buyback (cash)</option><option value="OUTSIDE_GOLD">Outside gold / old gold</option></select>
          <LookupInput name="originalTag" kind="tag" uppercase autoFocus placeholder="Original tag (own jewellery): fills customer, weights" className="sm:col-span-2" />
          <select name="locationId" data-remember="exchange-store" defaultValue={user.locationId ?? undefined} className="input">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
          <EntityPicker name="accountId" kind="customer" quickCreate="CUSTOMER" required fill={false} placeholder="Customer: name or mobile" className="sm:col-span-2" />
          <input name="description" placeholder="Description" className="input" />
          <select name="purity" className="input">{["22K", "18K", "14K", "24K"].map((p) => <option key={p}>{p}</option>)}</select>
          <input name="touch" type="number" step="0.01" placeholder="Tested touch % (blank = std)" className="input" />
          <input name="grossWeight" type="number" step="0.001" placeholder="Gross wt (blank = from tag)" className="input" />
          <input name="netWeight" type="number" step="0.001" placeholder="Net wt" className="input" />
          <input name="diamondCts" type="number" step="0.001" placeholder="Diamond ct" className="input" />
          <input name="diamondValue" type="number" step="0.01" placeholder="Diamond value at today's rate" className="input" />
          <input name="metalRate" type="number" step="0.01" placeholder={`24K rate (₹${rates.get("GOLD|24K") ?? ""})`} className="input" />
          <input name="metalPct" type="number" step="0.01" placeholder="Override gold % (manager)" className="input" />
          <div className="sm:col-span-2"><Submit>Value &amp; credit customer</Submit></div>
        </ActionForm>
      </Section>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm"><thead><tr><th>No.</th><th>Date</th><th>Kind</th><th>Customer</th><th>Tag</th><th className="text-right">Net</th><th className="text-right">Touch</th><th className="text-right">Fine</th><th className="text-right">Metal</th><th className="text-right">Dia</th><th className="text-right">Value</th><th>Status</th><th /></tr></thead>
          <tbody>{list.map((e) => <tr key={e.id}><td className="font-mono">{e.exchangeNo}</td><td>{date(e.createdAt)}</td><td className="text-xs">{e.kind.replace("_", " ").toLowerCase()}</td><td>{e.account.name}</td><td className="font-mono text-xs">{e.originalTag}</td><td className="text-right">{n(e.netWeight).toFixed(3)}</td><td className="text-right">{n(e.touch)}%</td><td className="text-right">{n(e.fineWeight).toFixed(3)}</td><td className="text-right">{money(e.metalValue)} × {n(e.metalPct)}%</td><td className="text-right">{n(e.diamondValue) ? `${money(e.diamondValue)} × ${n(e.diamondPct)}%` : ""}</td><td className="text-right font-semibold">{money(e.finalValue)}</td><td><Badge value={e.status} /></td>
            <td>{e.status === "VALUED" && (e.kind === "OWN_EXCHANGE" ? <form action={markExchangeAdjusted}><input type="hidden" name="id" value={e.id} /><button className="btn-outline btn-sm">Mark adjusted</button></form> : <ActionForm action={payExchange} className="flex gap-1"><input type="hidden" name="id" value={e.id} /><select name="cashAccountId" className="input h-8 text-xs">{cashBank.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select><Submit className="btn-gold btn-sm">Pay</Submit></ActionForm>)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
