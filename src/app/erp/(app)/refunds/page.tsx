import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { date, money } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, PageHeader, Section } from "@/components/ui";
import { payRefund, requestRefund } from "../sales-actions";

export const metadata = { title: "Refunds" };

export default async function Refunds() {
  const user = await requireStaff("refunds.request");
  const [refunds, customers, cashBank, approvals] = await Promise.all([
    db.refund.findMany({ include: { account: true }, orderBy: { createdAt: "desc" } }),
    db.account.findMany({ where: { kind: "CUSTOMER", active: true }, orderBy: { name: "asc" } }),
    db.account.findMany({ where: { kind: { in: ["CASH", "BANK"] } }, orderBy: { name: "asc" } }),
    db.approvalRequest.findMany({ where: { entity: "Refund" } }),
  ]);
  const ap = new Map(approvals.map((a) => [a.entityId, a]));
  const canPay = user.permissions.has("refunds.approve");
  return (
    <div className="space-y-6">
      <PageHeader title="Refunds" subtitle="Store and online refunds: request → approval (per matrix) → payment voucher or credit note. Online orders are marked refunded." actions={<Link href="/erp/approvals" className="btn-outline">Approvals</Link>} />
      <Section title="Request a refund">
        <ActionForm action={requestRefund} className="grid gap-3 sm:grid-cols-4">
          <input name="sourceRef" placeholder="Bill no. (SB-…) or online order no." className="input font-mono" required />
          <select name="accountId" className="input"><option value="">Customer (auto from bill)</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <input name="amount" type="number" step="0.01" placeholder="Amount ₹" className="input" required />
          <select name="mode" className="input"><option value="BANK">Bank transfer</option><option value="CARD_REVERSAL">Card reversal</option><option value="UPI">UPI</option><option value="CASH">Cash</option><option value="CREDIT_NOTE">Credit note</option></select>
          <input name="reason" placeholder="Reason (defect, cancellation, price difference…)" className="input sm:col-span-3" required />
          <Submit>Submit for approval</Submit>
        </ActionForm>
      </Section>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm"><thead><tr><th>Refund</th><th>Date</th><th>Against</th><th>Customer</th><th className="text-right">Amount</th><th>Mode</th><th>Reason</th><th>Approver</th><th>Status</th><th /></tr></thead>
          <tbody>{refunds.map((r) => <tr key={r.id}><td className="font-mono">{r.refundNo}</td><td>{date(r.createdAt)}</td><td className="font-mono text-xs">{r.sourceRef}</td><td>{r.account?.name ?? "Online customer"}</td><td className="text-right">{money(r.amount)}</td><td className="text-xs">{r.mode}</td><td className="text-xs">{r.reason}</td><td className="text-xs">{ap.get(r.id)?.approverRole}{r.decidedBy && ` · ${r.decidedBy}`}</td><td><Badge value={r.status} /></td>
            <td>{r.status === "APPROVED" && canPay && <ActionForm action={payRefund} className="flex gap-1"><input type="hidden" name="id" value={r.id} />{r.mode !== "CREDIT_NOTE" && <select name="cashAccountId" className="input h-8 text-xs">{cashBank.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>}<Submit className="btn-gold btn-sm">{r.mode === "CREDIT_NOTE" ? "Issue CN" : "Pay"}</Submit></ActionForm>}
              {r.paymentVoucherId && <Link className="text-gold-700 underline" href={`/erp/vouchers/${r.paymentVoucherId}`}>voucher</Link>}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
