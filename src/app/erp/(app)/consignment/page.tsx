import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { ageDays, date, money } from "@/lib/format";
import { PageHeader, Stat } from "@/components/ui";
import { consignmentReturn, consignmentSell, consignorPurchase, consignorReturn } from "../sales-actions";

export const metadata = { title: "Consignment" };

export default async function Consignment() {
  await requireStaff("consignment.manage");
  const [outLines, inItems] = await Promise.all([
    db.voucherItem.findMany({ where: { lineStatus: "OPEN", itemId: { not: null }, voucher: { type: "ISSUE", purpose: { in: ["APPROVAL", "CONSIGNMENT"] }, status: "POSTED" } }, include: { voucher: { include: { account: true } }, item: true }, orderBy: { voucher: { date: "asc" } } }),
    db.inventoryItem.findMany({ where: { owned: false, status: { in: ["IN_STOCK", "ON_APPROVAL", "RESERVED"] } }, include: { supplier: true, variant: { include: { product: true } }, location: true }, orderBy: { receivedAt: "asc" } }),
  ]);
  const out = outLines.filter((l) => l.item?.status === "ON_APPROVAL");
  const age = ageDays;
  return (
    <div className="space-y-6">
      <PageHeader title="Consignment & approval" subtitle="Goods out on approval / memo to customers and dealers, and consignment stock received from suppliers (not owned)."
        actions={<><Link href="/erp/vouchers/new?type=ISSUE&purpose=APPROVAL" className="btn-outline">Issue on approval</Link><Link href="/erp/vouchers/new?type=RECEIVE&purpose=CONSIGNMENT" className="btn-primary">Receive consignment</Link></>} />
      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Pieces out on approval" value={out.length} />
        <Stat label="Approval value (cost)" value={money(out.reduce((s, l) => s + n(l.item?.costPrice), 0))} />
        <Stat label="Consignment-in pieces" value={inItems.length} />
        <Stat label="Consignment-in gross" value={`${inItems.reduce((s, i) => s + n(i.grossWeight), 0).toFixed(3)} g`} />
      </div>
      <h2 className="font-serif text-xl font-semibold">Out on approval / memo</h2>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm"><thead><tr><th>Memo</th><th>Date</th><th>Days</th><th>Party</th><th>Tag</th><th>Item</th><th className="text-right">Gross</th><th className="text-right">Value</th><th /></tr></thead>
          <tbody>{out.map((l) => <tr key={l.id}><td><Link href={`/erp/vouchers/${l.voucherId}`} className="font-mono text-gold-700">{l.voucher.number}</Link></td><td>{date(l.voucher.date)}</td><td className={age(l.voucher.date) > 15 ? "font-semibold text-red-700" : ""}>{age(l.voucher.date)}</td><td>{l.voucher.account?.name ?? l.voucher.partyName}</td><td className="font-mono text-xs">{l.item?.tagNumber}</td><td>{l.description}</td><td className="text-right">{n(l.grossWeight).toFixed(3)}</td><td className="text-right">{money(l.amount)}</td>
            <td className="flex gap-1"><form action={consignmentReturn}><input type="hidden" name="voucherId" value={l.voucherId} /><input type="hidden" name="itemId" value={l.itemId!} /><button className="btn-outline btn-sm">Returned</button></form><form action={consignmentSell}><input type="hidden" name="voucherId" value={l.voucherId} /><input type="hidden" name="itemId" value={l.itemId!} /><button className="btn-gold btn-sm">Sold → bill</button></form></td></tr>)}</tbody>
        </table>
      </div>
      <h2 className="font-serif text-xl font-semibold">Consignment received (supplier-owned)</h2>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm"><thead><tr><th>Tag</th><th>Item</th><th>Consignor</th><th>Site</th><th>Received</th><th>Days</th><th className="text-right">Gross</th><th className="text-right">Cost</th><th>Status</th><th /></tr></thead>
          <tbody>{inItems.map((i) => <tr key={i.id}><td><Link href={`/erp/tag-query?tag=${i.tagNumber}`} className="font-mono text-gold-700">{i.tagNumber}</Link></td><td>{i.variant.product.name}</td><td>{i.supplier?.name}</td><td>{i.location.name}</td><td>{date(i.receivedAt)}</td><td>{age(i.receivedAt)}</td><td className="text-right">{n(i.grossWeight).toFixed(3)}</td><td className="text-right">{money(i.costPrice)}</td><td className="text-xs">{i.status.toLowerCase().replace("_", " ")}</td>
            <td className="flex gap-1">{i.status === "IN_STOCK" && <><form action={consignorReturn}><input type="hidden" name="itemId" value={i.id} /><button className="btn-outline btn-sm">Return</button></form><form action={consignorPurchase} className="flex gap-1"><input type="hidden" name="itemId" value={i.id} /><input name="cost" type="number" defaultValue={n(i.costPrice) || ""} className="input h-8 w-24 text-xs" /><button className="btn-gold btn-sm">Purchase</button></form></>}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="text-sm text-muted">Sold consignment-in pieces appear in the <Link className="underline" href="/erp/reports/consignment-outstanding">consignment outstanding</Link> report so the consignor can be settled.</p>
    </div>
  );
}
