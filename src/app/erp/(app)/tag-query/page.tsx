import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { TOUCH, n } from "@/lib/erp";
import { ageDays, dateTime, money } from "@/lib/format";
import { lineForTag } from "@/lib/tag-line";
import { calcLine } from "@/lib/voucher-calc";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, KV, PageHeader, Section } from "@/components/ui";
import { Suspense } from "react";
import { TagActivity } from "@/components/erp/related";
import { modifyTag } from "../stock-actions";

export const metadata = { title: "Tag query" };

/** Taging → Query / Tag Modification / History. */
export default async function TagQuery({ searchParams }: PageProps<"/erp/tag-query">) {
  const user = await requireStaff("inventory.view");
  const sp = await searchParams;
  const tag = typeof sp.tag === "string" ? sp.tag.trim().toUpperCase() : "";
  const wt = typeof sp.wt === "string" ? Number(sp.wt) : 0;
  const item = tag ? await db.inventoryItem.findFirst({ where: { OR: [{ tagNumber: tag }, { huid: tag }, { rfid: tag }] }, include: { location: true, supplier: true, variant: { include: { stones: true, product: { include: { category: true, images: { take: 1 } } } } }, movements: { include: { user: true, fromLocation: true, toLocation: true }, orderBy: { createdAt: "asc" } }, voucherItems: { include: { voucher: { include: { account: true } } }, orderBy: { voucher: { date: "asc" } } }, inwardItem: { include: { inward: true } } } }) : null;
  const near = wt ? await db.inventoryItem.findMany({ where: { status: "IN_STOCK", grossWeight: { gte: wt - 0.25, lte: wt + 0.25 } }, include: { variant: { include: { product: true } }, location: true }, take: 50, orderBy: { grossWeight: "asc" } }) : [];
  const priced = item ? await lineForTag(item.tagNumber) : null;
  const sale = priced ? calcLine(priced.line) : null;
  const canEdit = user.permissions.has("inventory.adjust");
  const p = item?.variant.product;
  return (
    <div className="space-y-6">
      <PageHeader title="Tag query" subtitle="Scan a tag / HUID / RFID for weights, costing vs sale value, diamond quality, certificate and full voucher history. Or search stock by weight." />
      <div className="flex flex-wrap gap-3">
        <form className="flex gap-2"><input name="tag" defaultValue={tag} autoFocus placeholder="Tag / HUID / RFID" className="input w-56 font-mono uppercase" /><button className="btn-primary">Query</button></form>
        <form className="flex gap-2"><input name="wt" type="number" step="0.001" defaultValue={wt || ""} placeholder="Wt search (g ± 0.25)" className="input w-48" /><button className="btn-outline">Wt search</button></form>
      </div>
      {tag && !item && <p className="text-sm text-red-700">Tag {tag} not found.</p>}
      {near.length > 0 && (
        <div className="card overflow-x-auto"><table className="tbl text-sm"><thead><tr><th>Tag</th><th>Item</th><th>Site</th><th className="text-right">Gross</th><th className="text-right">Net</th></tr></thead>
          <tbody>{near.map((i) => <tr key={i.id}><td><Link href={`?tag=${i.tagNumber}`} className="font-mono text-gold-700">{i.tagNumber}</Link></td><td>{i.variant.product.name}</td><td>{i.location.name}</td><td className="text-right">{n(i.grossWeight).toFixed(3)}</td><td className="text-right">{n(i.netWeight).toFixed(3)}</td></tr>)}</tbody></table></div>
      )}
      {item && p && sale && priced && (
        <>
          <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
            <Section title={`${item.tagNumber} · ${p.name}`}>
              <div className="mb-3 flex gap-2"><Badge value={item.status} />{!item.owned && <Badge value="CONSIGNMENT" />}</div>
              <KV items={[["Item", <Link key="p" href={`/erp/products/${p.id}`} className="text-gold-700 underline">{p.code} · {p.category.name}</Link>], ["SKU", item.variant.sku], ["Purity / touch", `${p.metalType} ${p.purity} · ${TOUCH[p.purity] ?? "—"}%`], ["Site", item.location.name], ["Gross wt", `${n(item.grossWeight).toFixed(3)} g`], ["Less wt", `${(n(item.grossWeight) - n(item.netWeight)).toFixed(3)} g`], ["Net wt", `${n(item.netWeight).toFixed(3)} g`], ["Fine", `${((n(item.netWeight) * (TOUCH[p.purity] ?? 0)) / 100).toFixed(3)} g`], ["Diamond", `${priced.line.diamondCts} ct${item.diamondQuality ? ` · ${item.diamondQuality}` : ""}`], ["Dia colour / clarity", item.variant.stones.filter((s) => s.type === "DIAMOND").map((s) => [s.color, s.clarity].filter(Boolean).join("/")).join(", ") || "—"], ["Stones", `${priced.line.stoneCts} ct`], ["HUID", item.huid], ["Certificate", [item.certLab, item.certificateNo].filter(Boolean).join(" ") || "—"], ["Supplier", item.supplier?.name], ["Karigar", item.karigarName], ["RFID", item.rfid], ["Received", dateTime(item.receivedAt)], ["Age", `${ageDays(item.receivedAt)} days`]]} />
            </Section>
            <div className="space-y-4">
              {p.images[0] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.images[0].url} alt={p.name} className="card aspect-square w-full object-cover" />
              )}
              <div className="card space-y-1 p-4 text-sm">
                <div className="flex justify-between"><span>Costing</span><b>{money(item.costPrice)}</b></div>
                <div className="flex justify-between"><span>Metal @ {money(priced.line.metalRate)}</span><span>{money(sale.metalValue)}</span></div>
                <div className="flex justify-between"><span>Labour</span><span>{money(sale.labourAmount)}</span></div>
                <div className="flex justify-between"><span>Diamond + stone</span><span>{money(sale.diamondValue + priced.line.stoneValue)}</span></div>
                <div className="flex justify-between border-t pt-1"><span>Sale value (pre-GST)</span><b>{money(sale.amount)}</b></div>
                <div className="flex justify-between"><span>MRP</span><span>{item.mrp ? money(item.mrp) : "—"}</span></div>
                <div className="flex justify-between text-emerald-700"><span>Margin</span><span>{item.costPrice ? `${money(sale.amount - n(item.costPrice))} (${Math.round(((sale.amount - n(item.costPrice)) / sale.amount) * 100)}%)` : "—"}</span></div>
              </div>
            </div>
          </div>
          <Section title="Voucher history">
            <table className="tbl text-sm"><thead><tr><th>Date</th><th>Voucher</th><th>Type</th><th>Party</th><th className="text-right">Gross</th><th className="text-right">Amount</th><th>Line</th></tr></thead>
              <tbody>
                {item.inwardItem && <tr><td>{dateTime(item.inwardItem.inward.createdAt)}</td><td><Link href={`/erp/inward/${item.inwardItem.inward.id}`} className="font-mono text-gold-700">{item.inwardItem.inward.inwardNo}</Link></td><td>HO inward</td><td>{item.supplier?.name}</td><td className="text-right">{n(item.inwardItem.grossWeight).toFixed(3)}</td><td /><td>{item.inwardItem.qcStatus}</td></tr>}
                {item.voucherItems.map((v) => <tr key={v.id}><td>{dateTime(v.voucher.date)}</td><td><Link href={`/erp/vouchers/${v.voucherId}`} className="font-mono text-gold-700">{v.voucher.number}</Link></td><td>{v.voucher.type}{v.voucher.purpose !== "GENERAL" ? ` · ${v.voucher.purpose}` : ""}</td><td>{v.voucher.account?.name ?? v.voucher.partyName}</td><td className="text-right">{n(v.grossWeight).toFixed(3)}</td><td className="text-right">{money(v.amount)}</td><td className="text-xs">{v.voucher.status === "CANCELLED" ? "cancelled" : v.lineStatus}</td></tr>)}
              </tbody>
            </table>
          </Section>
          <Section title="Movement history">
            <table className="tbl text-sm"><thead><tr><th>When</th><th>Movement</th><th>From → to</th><th>Status after</th><th>Reference</th><th>By</th><th>Note</th></tr></thead>
              <tbody>{item.movements.map((m) => <tr key={m.id}><td>{dateTime(m.createdAt)}</td><td className="text-xs">{m.type}</td><td>{[m.fromLocation?.name, m.toLocation?.name].filter(Boolean).join(" → ")}</td><td><Badge value={m.statusAfter} /></td><td className="font-mono text-xs">{m.reference}</td><td>{m.user?.name}</td><td className="max-w-xs text-xs text-muted">{m.note}</td></tr>)}</tbody>
            </table>
          </Section>
          <Suspense fallback={null}>
            <TagActivity tag={item.tagNumber} />
          </Suspense>
          {canEdit && ["IN_STOCK", "RESERVED"].includes(item.status) && (
            <Section title="Tag modification">
              <ActionForm action={modifyTag} className="grid gap-3 sm:grid-cols-5">
                <input type="hidden" name="id" value={item.id} />
                {([["grossWeight", "Gross wt", n(item.grossWeight)], ["netWeight", "Net wt", n(item.netWeight)], ["diamondCts", "Dia ct", n(item.diamondCts)], ["stoneCts", "Stone ct", n(item.stoneCts)], ["costPrice", "Cost", n(item.costPrice)], ["labourCost", "Labour cost", n(item.labourCost)], ["mrp", "MRP", n(item.mrp)]] as const).map(([k, l, v]) => <label key={k} className="text-xs"><span className="field-label">{l}</span><input name={k} type="number" step="0.001" defaultValue={v || ""} className="input" /></label>)}
                {([["diamondQuality", "Dia quality", item.diamondQuality], ["huid", "HUID", item.huid], ["certLab", "Cert lab", item.certLab], ["certificateNo", "Certificate no.", item.certificateNo], ["rfid", "RFID (Feed RFID)", item.rfid], ["karigarName", "Karigar", item.karigarName], ["remarks", "Remarks", item.remarks]] as const).map(([k, l, v]) => <label key={k} className="text-xs"><span className="field-label">{l}</span><input name={k} defaultValue={v ?? ""} className="input" /></label>)}
                <div className="flex items-end"><Submit>Save changes</Submit></div>
              </ActionForm>
            </Section>
          )}
        </>
      )}
    </div>
  );
}
