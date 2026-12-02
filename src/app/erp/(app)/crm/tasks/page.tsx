import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime, fromNow } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, PageHeader, Section } from "@/components/ui";
import { createReminder, toggleReminder } from "../../crm-actions";

export const metadata = { title: "To-do & reminders" };

/** Feeding → Reminder / To Do Task. Also lists cheques due (PDC) and overdue receivables as auto-reminders. */
export default async function Tasks() {
  const user = await requireStaff("crm.manage");
  const [tasks, customers, pdc] = await Promise.all([
    db.reminder.findMany({ include: { account: true }, orderBy: [{ done: "asc" }, { dueAt: "asc" }], take: 200 }),
    db.account.findMany({ where: { kind: { in: ["CUSTOMER", "SUPPLIER", "KARIGAR"] } }, orderBy: { name: "asc" } }),
    db.voucher.findMany({ where: { pdc: true, status: "POSTED", chequeDate: { gte: fromNow(-7) } }, include: { account: true }, orderBy: { chequeDate: "asc" }, take: 20 }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title="To-do & reminders" subtitle="Calls, visits, payment follow-ups, birthday wishes." back={{ href: "/erp/crm", label: "CRM" }} />
      <Section title="Add">
        <ActionForm action={createReminder} className="grid gap-3 sm:grid-cols-5">
          <input name="title" placeholder="What" className="input sm:col-span-2" required />
          <select name="kind" className="input"><option>TASK</option><option>CALL</option><option>VISIT</option><option>PAYMENT</option><option>BIRTHDAY</option><option>ANNIVERSARY</option></select>
          <input name="dueAt" type="datetime-local" className="input" required />
          <select name="accountId" className="input"><option value="">Party (optional)</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <input name="notes" placeholder="Notes" className="input sm:col-span-4" />
          <Submit>Add</Submit>
        </ActionForm>
      </Section>
      {pdc.length > 0 && (
        <Section title="Post-dated cheques">
          <ul className="text-sm">{pdc.map((v) => <li key={v.id}><Link href={`/erp/vouchers/${v.id}`} className="font-mono text-gold-700">{v.number}</Link> · {v.account?.name} · cheque {v.chequeNo} dated {v.chequeDate ? dateTime(v.chequeDate) : ""}</li>)}</ul>
        </Section>
      )}
      <div className="card overflow-x-auto">
        <table className="tbl text-sm"><thead><tr><th /><th>Due</th><th>Kind</th><th>Task</th><th>Party</th><th>Notes</th></tr></thead>
          <tbody>{tasks.map((t) => <tr key={t.id} className={t.done ? "opacity-50" : ""}><td><form action={toggleReminder}><input type="hidden" name="id" value={t.id} /><button className="btn-outline btn-sm" aria-label={t.done ? "Reopen" : "Mark done"}>{t.done ? "↺" : "✓"}</button></form></td><td className={!t.done && t.dueAt < new Date() ? "font-semibold text-red-700" : ""}>{dateTime(t.dueAt)}</td><td><Badge value={t.kind} /></td><td className={t.done ? "line-through" : ""}>{t.title}{t.userId === user.id && <span className="ml-1 text-[10px] text-muted">(mine)</span>}</td><td>{t.account && <Link href={`/erp/accounts/${t.account.id}`} className="text-gold-700 hover:underline">{t.account.name}</Link>}</td><td className="text-xs text-muted">{t.notes}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
