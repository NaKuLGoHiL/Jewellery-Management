import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { date, money } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, KV, PageHeader, Section } from "@/components/ui";
import { addAdvance, allocateTag, setSalesOrderStatus } from "../../sales-actions";

export default async function SalesOrderPage({ params }: PageProps<"/erp/sales-orders/[id]">) {
  await requireStaff("salesorders.manage");
  const { id } = await params;
  const so = await db.salesOrder.findUnique({ where: { id }, include: { account: true, location: true, items: true, jobCards: { include: { karigar: true } }, vouchers: { orderBy: { date: "asc" } } } });
  if (!so) notFound();
  const [tags, cashBank] = await Promise.all([
    db.inventoryItem.findMany({ where: { id: { in: so.items.map((i) => i.inventoryItemId).filter(Boolean) as string[] } } }),
    db.account.findMany({ where: { kind: { in: ["CASH", "BANK"] } }, orderBy: { name: "asc" } }),
  ]);
  const tag = new Map(tags.map((t) => [t.id, t]));
  const open = !["DELIVERED", "CANCELLED"].includes(so.status);
  const billed = so.vouchers.filter((v) => v.type === "SALE" && v.status === "POSTED");
  return (
    <div className="space-y-6">
      <PageHeader title={`Order ${so.orderNo}`} subtitle={`${so.type} · ${so.account.name} · ${so.location.name}`} back={{ href: "/erp/sales-orders", label: "Sales orders" }}
        actions={<><Badge value={so.status} />
          {open && <Link href={`/erp/job-cards/new?order=${so.id}`} className="btn-outline btn-sm">Create job card</Link>}
          {open && <Link href={`/erp/vouchers/new?type=SALE&order=${so.id}`} className="btn-gold btn-sm">Bill / deliver</Link>}
          {open && <form action={setSalesOrderStatus}><input type="hidden" name="id" value={so.id} /><input type="hidden" name="status" value="CANCELLED" /><button className="btn-danger btn-sm">Cancel</button></form>}</>} />
      <Section title="Order">
        <KV items={[["Order date", date(so.orderDate)], ["Delivery", so.deliveryDate ? date(so.deliveryDate) : "—"], ["Customer", <Link key="c" className="text-gold-700 underline" href={`/erp/accounts/${so.account.id}`}>{so.account.name}</Link>], ["Mobile", so.account.mobile], ["Corporate PO", so.poReference], ["Gold rate", so.rateFixed ? `Booked at ${money(so.fixedRate)}/g` : "At billing date"], ["Estimate (incl. GST)", money(so.estimate)], ["Advance", money(so.advance)], ["Balance (est.)", money(n(so.estimate) - n(so.advance))], ["Notes", so.notes], ["Created by", so.createdBy]]} />
      </Section>
      <Section title="Items">
        <table className="tbl text-sm">
          <thead><tr><th>Description</th><th>Purity</th><th>Size</th><th className="text-right">Pcs</th><th className="text-right">Net</th><th className="text-right">Dia</th><th className="text-right">Rate</th><th className="text-right">Est.</th><th>Allocated tag</th></tr></thead>
          <tbody>
            {so.items.map((i) => {
              const t = i.inventoryItemId ? tag.get(i.inventoryItemId) : null;
              return (
                <tr key={i.id}>
                  <td>{i.description}{i.remarks && <span className="block text-xs text-muted">{i.remarks}</span>}</td><td>{i.purity}</td><td>{i.size}</td><td className="text-right">{i.pcs}</td><td className="text-right">{n(i.netWeight).toFixed(3)}</td><td className="text-right">{n(i.diamondCts) || ""}</td><td className="text-right">{money(i.rate)}</td><td className="text-right">{money(i.estValue)}</td>
                  <td>
                    {t && <Link href={`/erp/tag-query?tag=${t.tagNumber}`} className="mr-2 font-mono text-gold-700">{t.tagNumber}</Link>}
                    {open && (
                      <ActionForm action={allocateTag} className="inline-flex gap-1">
                        <input type="hidden" name="lineId" value={i.id} />
                        <input name="tag" placeholder={t ? "Change tag" : "Scan tag"} className="input h-8 w-28 text-xs" />
                        <Submit className="btn-outline btn-sm">Reserve</Submit>
                      </ActionForm>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Section>
      {open && (
        <Section title="Receive advance / instalment">
          <ActionForm action={addAdvance} className="flex flex-wrap gap-2">
            <input type="hidden" name="id" value={so.id} />
            <input name="amount" type="number" step="0.01" placeholder="Amount ₹" className="input w-40" />
            <select name="cashAccountId" className="input w-56">{cashBank.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
            <Submit>Post receipt</Submit>
          </ActionForm>
        </Section>
      )}
      <Section title="Production" actions={open ? <Link href={`/erp/job-cards/new?order=${so.id}`} className="btn-outline btn-sm">New job card</Link> : undefined}>
        {so.jobCards.length ? <ul className="text-sm">{so.jobCards.map((j) => <li key={j.id}><Link className="font-mono text-gold-700" href={`/erp/job-cards/${j.id}`}>{j.jobNo}</Link> · {j.karigar.name} · {j.quantity} pc · <Badge value={j.status} /></li>)}</ul> : <p className="text-sm text-muted">No job card yet. Allocate a tag from stock, or create a job card to manufacture.</p>}
      </Section>
      <Section title="Vouchers">
        <table className="tbl text-sm"><thead><tr><th>Voucher</th><th>Type</th><th>Date</th><th className="text-right">Amount</th><th>Status</th></tr></thead>
          <tbody>{so.vouchers.map((v) => <tr key={v.id}><td><Link href={`/erp/vouchers/${v.id}`} className="font-mono text-gold-700">{v.number}</Link></td><td>{v.type}</td><td>{date(v.date)}</td><td className="text-right">{money(v.total)}</td><td><Badge value={v.status} /></td></tr>)}</tbody>
        </table>
        {billed.length > 0 && <p className="mt-2 text-sm text-emerald-700">Billed via {billed.map((b) => b.number).join(", ")}.</p>}
      </Section>
    </div>
  );
}
