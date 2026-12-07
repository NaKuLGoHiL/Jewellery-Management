import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { date, money } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, PageHeader, Section } from "@/components/ui";
import { createLead, updateLead } from "../../crm-actions";

export const metadata = { title: "Leads" };
const STAGES = ["NEW", "CONTACTED", "QUALIFIED", "WON", "LOST"];

export default async function Leads() {
  await requireStaff("crm.manage");
  const [leads, staff] = await Promise.all([db.lead.findMany({ include: { account: true }, orderBy: [{ nextFollowUp: "asc" }, { createdAt: "desc" }] }), db.user.findMany({ where: { active: true }, orderBy: { name: "asc" } })]);
  return (
    <div className="space-y-6">
      <PageHeader title="Leads" subtitle="Walk-ins, website enquiries, referrals and exhibitions; WON converts to a customer account." back={{ href: "/erp/crm", label: "CRM" }} />
      <div className="grid gap-3 lg:grid-cols-5">
        {STAGES.map((s) => (
          <div key={s} className="min-h-40 rounded-3xl bg-[var(--erp-subtle)] p-3">
            <div className="mb-2 flex items-center justify-between"><Badge value={s} /><span className="text-xs text-muted">{leads.filter((l) => l.status === s).length}</span></div>
            <div className="space-y-2">
              {leads.filter((l) => l.status === s).map((l) => (
                <div key={l.id} className="space-y-0.5 rounded-2xl border border-line bg-white p-3 text-xs shadow-[var(--erp-shadow)]">
                  <div className="font-semibold">{l.name}</div>
                  <div className="text-muted">{[l.phone, l.source.toLowerCase().replace("_", " "), l.interest].filter(Boolean).join(" · ")}</div>
                  {l.budget && <div>Budget {money(l.budget)}</div>}
                  {l.nextFollowUp && <div className={l.nextFollowUp < new Date() && !["WON", "LOST"].includes(s) ? "text-red-700" : ""}>Follow-up {date(l.nextFollowUp)}</div>}
                  {l.account && <Link href={`/erp/accounts/${l.account.id}`} className="text-gold-700 underline">customer a/c</Link>}
                  {!["WON", "LOST"].includes(s) && (
                    <form action={updateLead} className="mt-1 space-y-1">
                      <input type="hidden" name="id" value={l.id} />
                      <input name="note" placeholder="Note" className="input h-7 text-xs" />
                      <div className="flex gap-1"><input name="nextFollowUp" type="date" className="input h-7 text-xs" /><select name="status" defaultValue={STAGES[STAGES.indexOf(s) + 1]} className="input h-7 text-xs">{STAGES.map((x) => <option key={x}>{x}</option>)}</select><button className="btn-outline btn-sm h-7">Go</button></div>
                    </form>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Section title="Add lead">
        <ActionForm action={createLead} className="grid gap-3 sm:grid-cols-4">
          <input name="name" placeholder="Name" className="input" required />
          <input name="phone" placeholder="Phone" className="input" />
          <input name="email" placeholder="Email" className="input" />
          <select name="source" className="input"><option>WALK_IN</option><option>WEBSITE</option><option>REFERRAL</option><option>INSTAGRAM</option><option>EXHIBITION</option></select>
          <input name="interest" placeholder="Interest (bridal set, solitaire…)" className="input" />
          <input name="budget" type="number" placeholder="Budget ₹" className="input" />
          <select name="assignedTo" className="input"><option value="">Assign to…</option>{staff.map((u) => <option key={u.id} value={u.name}>{u.name}</option>)}</select>
          <input name="nextFollowUp" type="date" className="input" />
          <input name="notes" placeholder="Notes" className="input sm:col-span-3" />
          <Submit>Add lead</Submit>
        </ActionForm>
      </Section>
    </div>
  );
}
