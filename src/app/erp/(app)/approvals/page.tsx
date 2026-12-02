import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime, money } from "@/lib/format";
import { ActionForm } from "@/components/action-form";
import { Badge, PageHeader, Stat } from "@/components/ui";
import { decideApproval } from "../settings-actions";

export const metadata = { title: "Approvals" };

const LINK: Record<string, (id: string) => string> = {
  PurchaseOrder: (id) => `/erp/purchase-orders/${id}`,
  PurchaseRequest: () => `/erp/purchase-requests`,
  Refund: () => `/erp/refunds`,
};

/** M19: approval inbox (maker-checker). Each request is routed to a role by the approval matrix. */
export default async function Approvals({ searchParams }: PageProps<"/erp/approvals">) {
  const user = await requireStaff("approvals.decide");
  const sp = await searchParams;
  const all = sp.all === "1";
  const mine = user.roleName === "Administrator" ? {} : { approverRole: user.roleName };
  const [pending, decided] = await Promise.all([
    db.approvalRequest.findMany({ where: { status: "PENDING", ...(all ? {} : mine) }, orderBy: { createdAt: "asc" } }),
    db.approvalRequest.findMany({ where: { status: { not: "PENDING" } }, orderBy: { decidedAt: "desc" }, take: 30 }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title="Approvals" subtitle={`Inbox for ${user.roleName}. Requests are routed by the approval matrix (Settings → approval rules); you cannot approve your own request.`} actions={<Link href={all ? "/erp/approvals" : "?all=1"} className="btn-outline">{all ? "Only mine" : "All roles"}</Link>} />
      <div className="grid gap-4 sm:grid-cols-3"><Stat label="Waiting for me" value={pending.filter((p) => user.roleName === "Administrator" || p.approverRole === user.roleName).length} /><Stat label="Pending value" value={money(pending.reduce((s, p) => s + Number(p.amount), 0))} /><Stat label="Decided (recent)" value={decided.length} /></div>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm"><thead><tr><th>Raised</th><th>Kind</th><th>Summary</th><th className="text-right">Amount</th><th>By</th><th>Approver</th><th>Decision</th></tr></thead>
          <tbody>{pending.map((p) => <tr key={p.id}><td>{dateTime(p.createdAt)}</td><td><Badge value={p.kind} /></td><td><Link className="text-gold-700 hover:underline" href={LINK[p.entity]?.(p.entityId) ?? "#"}>{p.summary}</Link></td><td className="text-right">{money(p.amount)}</td><td>{p.requestedBy}</td><td>{p.approverRole}</td>
            <td><ActionForm action={decideApproval} className="flex gap-1"><input type="hidden" name="id" value={p.id} /><input name="comment" placeholder="Comment" className="input h-8 w-36 text-xs" /><button name="decision" value="APPROVED" className="btn-primary btn-sm">Approve</button><button name="decision" value="REJECTED" className="btn-danger btn-sm">Reject</button></ActionForm></td></tr>)}</tbody>
        </table>
        {pending.length === 0 && <p className="p-6 text-center text-sm text-muted">Nothing waiting.</p>}
      </div>
      <h2 className="font-serif text-xl font-semibold">Recently decided</h2>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm"><thead><tr><th>Decided</th><th>Kind</th><th>Summary</th><th className="text-right">Amount</th><th>Requested by</th><th>Decided by</th><th>Comment</th><th>Status</th></tr></thead>
          <tbody>{decided.map((p) => <tr key={p.id}><td>{p.decidedAt ? dateTime(p.decidedAt) : ""}</td><td className="text-xs">{p.kind}</td><td>{p.summary}</td><td className="text-right">{money(p.amount)}</td><td>{p.requestedBy}</td><td>{p.decidedBy}</td><td className="text-xs">{p.comment}</td><td><Badge value={p.status} /></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
