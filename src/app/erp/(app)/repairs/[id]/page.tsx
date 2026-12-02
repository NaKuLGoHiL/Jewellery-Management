import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { company, n, r3 } from "@/lib/erp";
import { date, dateTime, money } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, KV, PageHeader, Section } from "@/components/ui";
import { repairStep } from "../../sales-actions";

type LogEntry = { at: string; by: string; status: string; note?: string };

export default async function RepairPage({ params }: PageProps<"/erp/repairs/[id]">) {
  await requireStaff("repairs.manage");
  const { id } = await params;
  const [r, karigars, cashBank, co] = await Promise.all([
    db.repair.findUnique({ where: { id }, include: { account: true, location: true, voucher: true } }),
    db.account.findMany({ where: { kind: "KARIGAR" }, orderBy: { name: "asc" } }),
    db.account.findMany({ where: { kind: { in: ["CASH", "BANK"] } }, orderBy: { name: "asc" } }),
    company(),
  ]);
  if (!r) notFound();
  const log = (r.log as LogEntry[]) ?? [];
  const charge = n(r.charge ?? r.estimate);
  const gst = Math.round(charge * n(co.repairGstPct)) / 100;
  return (
    <div className="space-y-6">
      <PageHeader title={`Repair ${r.repairNo}`} subtitle={`${r.itemName} · ${r.account.name} · ${r.location.name}`} back={{ href: "/erp/repairs", label: "Repairs" }} actions={<Badge value={r.status} />} />
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Section title="Ticket">
          <KV items={[["Customer", r.account.name], ["Mobile", r.account.mobile], ["Work", r.description], ["Purity", r.purity], ["Gross in", `${n(r.grossWeightIn).toFixed(3)} g`], ["Net in", r.netWeightIn ? `${n(r.netWeightIn).toFixed(3)} g` : "—"], ["Gross out", r.grossWeightOut ? `${n(r.grossWeightOut).toFixed(3)} g (${r3(n(r.grossWeightOut) - n(r.grossWeightIn))} g)` : "—"], ["Our tag", r.ourTag ? <Link key="t" href={`/erp/tag-query?tag=${r.ourTag}`} className="font-mono text-gold-700">{r.ourTag}</Link> : "Outside piece"], ["Estimate", money(r.estimate)], ["Charge", r.charge ? money(r.charge) : "—"], ["Promised", r.promisedDate ? date(r.promisedDate) : "—"], ["Karigar", r.karigarName], ["Bill", r.voucher ? <Link key="v" href={`/erp/vouchers/${r.voucher.id}`} className="text-gold-700 underline">{r.voucher.number}</Link> : "—"]]} />
        </Section>
        {r.photoUrl ? <div className="card overflow-hidden"><Image src={r.photoUrl} alt={r.itemName} width={400} height={400} className="h-full w-full object-cover" /></div> : <div className="card grid place-items-center p-6 text-sm text-muted">No intake photo</div>}
      </div>
      {r.status === "RECEIVED" && (
        <Section title="Send to karigar">
          <ActionForm action={repairStep} className="flex flex-wrap gap-2">
            <input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="SENT_TO_KARIGAR" />
            <input name="karigarName" list="karigars" placeholder="Karigar / workshop" className="input w-64" /><datalist id="karigars">{karigars.map((k) => <option key={k.id} value={k.name} />)}<option value="In-house workshop" /></datalist>
            <input name="note" placeholder="Note" className="input w-64" />
            <Submit>Send</Submit>
          </ActionForm>
        </Section>
      )}
      {(r.status === "SENT_TO_KARIGAR" || r.status === "RECEIVED") && (
        <Section title="Mark ready">
          <ActionForm action={repairStep} className="flex flex-wrap gap-2">
            <input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="READY" />
            <input name="grossWeightOut" type="number" step="0.001" placeholder="Gross wt out (g)" className="input w-44" />
            <input name="charge" type="number" step="0.01" defaultValue={n(r.estimate) || ""} placeholder="Final charge ₹" className="input w-40" />
            <input name="note" placeholder="Note (gold added etc.)" className="input w-64" />
            <Submit>Ready for pickup</Submit>
          </ActionForm>
        </Section>
      )}
      {r.status === "READY" && (
        <Section title="Deliver & bill">
          <p className="mb-3 text-sm">Charge {money(charge)} + GST {n(co.repairGstPct)}% {money(gst)} = <b>{money(charge + gst)}</b></p>
          <ActionForm action={repairStep} className="flex flex-wrap gap-2">
            <input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="DELIVERED" />
            <select name="cashAccountId" className="input w-56"><option value="">On account (credit)</option>{cashBank.map((a) => <option key={a.id} value={a.id}>Paid · {a.name}</option>)}</select>
            <Submit className="btn-gold">Deliver</Submit>
          </ActionForm>
        </Section>
      )}
      {!["DELIVERED", "CANCELLED"].includes(r.status) && (
        <ActionForm action={repairStep}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="CANCELLED" /><Submit className="btn-danger btn-sm">Cancel ticket (return as is)</Submit></ActionForm>
      )}
      <Section title="History">
        <ol className="space-y-2 text-sm">{log.map((l, i) => <li key={i} className="flex gap-3"><span className="w-40 text-muted">{dateTime(l.at)}</span><Badge value={l.status} /><span>{l.note}</span><span className="text-muted">— {l.by}</span></li>)}</ol>
      </Section>
    </div>
  );
}
