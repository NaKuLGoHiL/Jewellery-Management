import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n, r3 } from "@/lib/erp";
import { date } from "@/lib/format";
import { Badge, PageHeader, Stat } from "@/components/ui";

export const metadata = { title: "Production planning" };

/** M3: material requirement planning across open sales orders and job cards. */
export default async function Production() {
  await requireStaff("production.manage");
  const [jobs, orders, raws] = await Promise.all([
    db.jobCard.findMany({ where: { status: { notIn: ["COMPLETED", "CANCELLED"] } }, include: { karigar: true, product: true, salesOrder: true, materials: true, receipts: true }, orderBy: [{ dueDate: "asc" }] }),
    db.salesOrder.findMany({ where: { status: "CONFIRMED" }, include: { account: true, items: true, jobCards: true }, orderBy: { deliveryDate: "asc" } }),
    db.rawMaterial.findMany({ where: { type: { in: ["METAL", "DIAMOND"] } }, include: { stock: true } }),
  ]);
  // Requirement per purity (fine gold) and diamonds, net of what is already issued.
  const need = new Map<string, number>();
  let diaNeed = 0;
  for (const j of jobs) {
    const pending = j.quantity - j.receipts.reduce((s, r) => s + r.pcs, 0);
    const issuedFine = j.materials.reduce((s, m) => s + (m.direction === "ISSUE" ? 1 : -1) * n(m.fineWeight), 0);
    const reqFine = (pending * n(j.targetNetWt) * n(j.touch)) / 100 * (1 + n(j.allowedLossPct) / 100);
    need.set("Fine gold (from jobs)", (need.get("Fine gold (from jobs)") ?? 0) + Math.max(0, reqFine - issuedFine));
    diaNeed += pending * n(j.targetDiaCts);
  }
  for (const o of orders.filter((o) => o.jobCards.length === 0)) {
    for (const i of o.items) {
      need.set("Fine gold (orders not yet planned)", (need.get("Fine gold (orders not yet planned)") ?? 0) + (i.pcs * n(i.netWeight) * (({ "24K": 99.9, "22K": 91.6, "18K": 75, "14K": 58.5 } as Record<string, number>)[i.purity] ?? 75)) / 100);
      diaNeed += n(i.diamondCts);
    }
  }
  const fineStock = raws.filter((r) => r.type === "METAL" && r.metalType === "GOLD").reduce((s, r) => s + r.stock.reduce((a, x) => a + n(x.quantity), 0) * ((({ "24K": 99.9, "22K": 91.6, "18K": 75, "14K": 58.5, "995": 99.5 } as Record<string, number>)[r.purity ?? ""] ?? 99.5) / 100), 0);
  const diaStock = raws.filter((r) => r.type === "DIAMOND").reduce((s, r) => s + r.stock.reduce((a, x) => a + n(x.quantity), 0), 0);
  const totalFineNeed = [...need.values()].reduce((s, x) => s + x, 0);
  const overdue = jobs.filter((j) => j.dueDate && j.dueDate < new Date()).length;
  return (
    <div className="space-y-6">
      <PageHeader title="Production planning" subtitle="Orders to plan, open job cards, material requirement vs stock, karigar load."
        actions={<><Link href="/erp/raw-materials" className="btn-outline">Raw material</Link><Link href="/erp/job-cards/new" className="btn-primary">New job card</Link></>} />
      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Open job cards" value={jobs.length} />
        <Stat label="Overdue jobs" value={overdue} />
        <Stat label="Fine gold needed / in stock" value={`${r3(totalFineNeed)} / ${r3(fineStock)} g`} />
        <Stat label="Diamonds needed / in stock" value={`${r3(diaNeed)} / ${r3(diaStock)} ct`} />
      </div>
      {(totalFineNeed > fineStock || diaNeed > diaStock) && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">Shortfall: {totalFineNeed > fineStock && `${r3(totalFineNeed - fineStock)} g fine gold `}{diaNeed > diaStock && `${r3(diaNeed - diaStock)} ct diamonds`}. <Link href="/erp/purchase-requests" className="underline">Raise a purchase request</Link></p>
      )}
      <h2 className="font-serif text-xl font-semibold">Orders waiting to be planned</h2>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm"><thead><tr><th>Order</th><th>Customer</th><th>Type</th><th>Delivery</th><th>Items</th><th /></tr></thead>
          <tbody>{orders.filter((o) => o.jobCards.length === 0).map((o) => <tr key={o.id}><td><Link href={`/erp/sales-orders/${o.id}`} className="font-mono text-gold-700">{o.orderNo}</Link></td><td>{o.account.name}</td><td>{o.type}</td><td>{o.deliveryDate ? date(o.deliveryDate) : "—"}</td><td className="text-xs">{o.items.map((i) => `${i.description} ×${i.pcs}`).join("; ")}</td><td><Link href={`/erp/job-cards/new?order=${o.id}`} className="btn-gold btn-sm">Plan job</Link></td></tr>)}</tbody>
        </table>
      </div>
      <h2 className="font-serif text-xl font-semibold">Open job cards</h2>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm"><thead><tr><th>Job</th><th>Karigar</th><th>Product</th><th>Order</th><th className="text-right">Pcs (recd)</th><th>Due</th><th>Priority</th><th>Status</th></tr></thead>
          <tbody>{jobs.map((j) => <tr key={j.id}><td><Link href={`/erp/job-cards/${j.id}`} className="font-mono text-gold-700">{j.jobNo}</Link></td><td>{j.karigar.name}</td><td>{j.product?.name ?? "—"}</td><td>{j.salesOrder?.orderNo ?? "Stock"}</td><td className="text-right">{j.quantity} ({j.receipts.reduce((s, r) => s + r.pcs, 0)})</td><td className={j.dueDate && j.dueDate < new Date() ? "text-red-700" : ""}>{j.dueDate ? date(j.dueDate) : "—"}</td><td>{j.priority}</td><td><Badge value={j.status} /></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
