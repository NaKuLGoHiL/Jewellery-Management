import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, PageHeader, Section } from "@/components/ui";
import { createCampaign, sendCampaign } from "../../crm-actions";

export const metadata = { title: "Campaigns" };
const SEGMENTS: [string, string][] = [["ALL", "All customers"], ["HNI", "HNI"], ["CORPORATE", "Corporate"], ["RETAIL", "Retail"], ["BIRTHDAY_MONTH", "Birthday this month"], ["ANNIVERSARY_MONTH", "Anniversary this month"], ["INACTIVE_180", "No purchase in 180 days"], ["MARKETING_CONSENT", "Online customers who opted in"]];

export default async function Campaigns() {
  await requireStaff("crm.manage");
  const list = await db.campaign.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <div className="space-y-6">
      <PageHeader title="Campaigns" subtitle="Segment-based SMS / email / WhatsApp campaigns. In this prototype, sending records the audience; no gateway is connected." back={{ href: "/erp/crm", label: "CRM" }} />
      <Section title="New campaign">
        <ActionForm action={createCampaign} className="grid gap-3 sm:grid-cols-4">
          <input name="name" placeholder="Campaign name" className="input" required />
          <select name="channel" className="input"><option>WHATSAPP</option><option>SMS</option><option>EMAIL</option></select>
          <select name="segment" className="input">{SEGMENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <input name="scheduledAt" type="datetime-local" className="input" />
          <textarea name="message" rows={3} placeholder="Message. Use {name} for the customer's name." className="input sm:col-span-3" required />
          <Submit>Save</Submit>
        </ActionForm>
      </Section>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm"><thead><tr><th>Campaign</th><th>Channel</th><th>Segment</th><th className="text-right">Audience</th><th>Scheduled</th><th>Sent</th><th>Status</th><th /></tr></thead>
          <tbody>{list.map((c) => <tr key={c.id}><td>{c.name}<span className="block max-w-sm truncate text-xs text-muted">{c.message}</span></td><td>{c.channel}</td><td className="text-xs">{SEGMENTS.find(([v]) => v === c.segment)?.[1] ?? c.segment}</td><td className="text-right">{c.audienceCount}</td><td>{c.scheduledAt ? dateTime(c.scheduledAt) : "—"}</td><td>{c.sentAt ? dateTime(c.sentAt) : "—"}</td><td><Badge value={c.status} /></td><td>{c.status !== "SENT" && <form action={sendCampaign}><input type="hidden" name="id" value={c.id} /><button className="btn-gold btn-sm">Send now</button></form>}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
