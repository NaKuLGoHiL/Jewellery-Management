import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { VOUCHER_LABEL, n } from "@/lib/erp";
import { date, dateTime, money } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { Badge, KV, PageHeader, Section } from "@/components/ui";
import { cancelVoucherAction } from "../../voucher-actions";

export default async function VoucherPage({ params, searchParams }: PageProps<"/erp/vouchers/[id]">) {
  const user = await requireStaff("accounts.view");
  const { id } = await params;
  const sp = await searchParams;
  const v = await db.voucher.findUnique({
    where: { id },
    include: {
      account: true,
      location: true,
      toLocation: true,
      createdBy: true,
      refVoucher: true,
      children: true,
      items: { include: { item: true, rawMaterial: true }, orderBy: { lineNo: "asc" } },
      entries: { include: { account: true } },
      settlements: { include: { account: true } },
    },
  });
  if (!v) notFound();
  const label = VOUCHER_LABEL[v.type];
  const stock = v.items.length > 0;
  const sum = (k: "grossWeight" | "netWeight" | "fineWeight" | "diamondCts" | "amount") => v.items.reduce((s, i) => s + n(i[k]), 0);
  const fine = v.entries.some((e) => n(e.fineDebit) || n(e.fineCredit));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${label} ${v.number}`}
        subtitle={<>{date(v.date)} · {v.location?.name ?? "No site"}{v.toLocation && ` → ${v.toLocation.name}`} · entered by {v.createdBy.name}, {dateTime(v.createdAt)}</>}
        back={{ href: `/erp/vouchers?type=${v.type}`, label: `${label} register` }}
        actions={
          <>
            <Badge value={v.status === "CANCELLED" ? "CANCELLED" : "POSTED"} />
            <Link href={`/erp/print/${v.id}`} target="_blank" className="btn-outline btn-sm">Print</Link>
            {v.type === "QUOTATION" && <Link href={`/erp/vouchers/new?type=SALE&from=${v.id}`} className="btn-gold btn-sm">Convert to sale</Link>}
            {v.type === "SALE" && v.status === "POSTED" && <Link href={`/erp/vouchers/new?type=SALE_RETURN`} className="btn-outline btn-sm">Sale return</Link>}
          </>
        }
      />
      {sp.saved && <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700">Saved and posted.</p>}
      {v.status === "CANCELLED" && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">Cancelled {v.cancelledAt && dateTime(v.cancelledAt)}: {v.cancelReason}</p>}

      <Section title="Details">
        <KV
          items={[
            ["Party", v.account?.code === "CASH_CUSTOMER" && v.partyName ? `${v.partyName} ${v.partyPhone ?? ""}` : v.account ? <Link className="text-gold-700 underline" href={`/erp/accounts/${v.account.id}`}>{v.account.name}</Link> : "—"],
            ["Series", v.series],
            ["Purpose", v.purpose !== "GENERAL" ? v.purpose.replace("_", " ") : "—"],
            ["Supplier bill", v.billNo ? `${v.billNo}${v.billDate ? ` · ${date(v.billDate)}` : ""}` : "—"],
            ["Cheque / ref", v.chequeNo ? `${v.chequeNo}${v.pdc ? " (PDC)" : ""}` : "—"],
            ["Due date", v.dueDate ? date(v.dueDate) : "—"],
            ["Tax", v.interState ? "IGST (inter-state)" : "CGST + SGST"],
            ["Narration", v.narration ?? "—"],
            ["Linked", v.refVoucher ? <Link className="text-gold-700 underline" href={`/erp/vouchers/${v.refVoucher.id}`}>{v.refVoucher.number}</Link> : v.children.map((c) => c.number).join(", ") || "—"],
          ]}
        />
      </Section>

      {stock && (
        <Section title="Lines">
          <div className="overflow-x-auto">
            <table className="tbl text-xs">
              <thead><tr><th>#</th><th>Tag</th><th>Description</th><th>Purity</th><th className="text-right">Pc</th><th className="text-right">Gross</th><th className="text-right">Net</th><th className="text-right">Tunch</th><th className="text-right">Fine</th><th className="text-right">Dia ct</th><th className="text-right">Metal</th><th className="text-right">Labour</th><th className="text-right">Dia/Stn</th><th className="text-right">Amount</th><th>Status</th></tr></thead>
              <tbody>
                {v.items.map((i) => (
                  <tr key={i.id}>
                    <td>{i.lineNo}</td>
                    <td>{i.item ? <Link className="font-mono text-gold-700" href={`/erp/tag-query?tag=${i.item.tagNumber}`}>{i.item.tagNumber}</Link> : i.rawMaterial?.code ?? "—"}</td>
                    <td>{i.description}{i.remarks && <span className="block text-muted">{i.remarks}</span>}</td>
                    <td>{i.purity}</td>
                    <td className="text-right">{i.pcs}</td>
                    <td className="text-right">{n(i.grossWeight).toFixed(3)}</td>
                    <td className="text-right">{n(i.netWeight).toFixed(3)}</td>
                    <td className="text-right">{n(i.touch) || ""}</td>
                    <td className="text-right">{n(i.fineWeight).toFixed(3)}</td>
                    <td className="text-right">{n(i.diamondCts) ? n(i.diamondCts).toFixed(3) : ""}</td>
                    <td className="text-right">{money(i.metalValue)}</td>
                    <td className="text-right">{money(i.labourAmount)}</td>
                    <td className="text-right">{money(n(i.diamondValue) + n(i.stoneValue))}</td>
                    <td className="text-right font-medium">{money(i.amount)}</td>
                    <td className="text-muted">{i.lineStatus !== "OPEN" ? i.lineStatus : ""}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold"><td colSpan={5}>Total</td><td className="text-right">{sum("grossWeight").toFixed(3)}</td><td className="text-right">{sum("netWeight").toFixed(3)}</td><td /><td className="text-right">{sum("fineWeight").toFixed(3)}</td><td className="text-right">{sum("diamondCts").toFixed(3)}</td><td colSpan={3} /><td className="text-right">{money(sum("amount"))}</td><td /></tr>
              </tfoot>
            </table>
          </div>
          <div className="mt-4 ml-auto max-w-xs space-y-1 text-sm">
            {[["Subtotal", v.subtotal], ["Discount", v.discount], ["Taxable", v.taxable], ["CGST", v.cgst], ["SGST", v.sgst], ["IGST", v.igst], ["TCS", v.tcs], ["Round off", v.roundOff]]
              .filter(([, x]) => n(x))
              .map(([k, x]) => <div key={String(k)} className="flex justify-between"><span className="text-muted">{String(k)}</span><span>{money(x)}</span></div>)}
            <div className="flex justify-between border-t border-line pt-1 font-semibold"><span>Total</span><span>{money(v.total)}</span></div>
            {n(v.settled) > 0 && <div className="flex justify-between"><span className="text-muted">Settled</span><span>{money(v.settled)}</span></div>}
            {n(v.total) - n(v.settled) > 0 && ["SALE", "PURCHASE"].includes(v.type) && <div className="flex justify-between font-semibold text-amber-700"><span>Balance on account</span><span>{money(n(v.total) - n(v.settled))}</span></div>}
          </div>
        </Section>
      )}

      {v.settlements.length > 0 && (
        <Section title="Payments">
          <table className="tbl"><thead><tr><th>Mode</th><th>Account</th><th>Reference</th><th className="text-right">Amount</th></tr></thead>
            <tbody>{v.settlements.map((s) => <tr key={s.id}><td>{s.mode}</td><td>{s.account.name}</td><td>{s.reference ?? "—"}</td><td className="text-right">{money(s.amount)}</td></tr>)}</tbody>
          </table>
        </Section>
      )}

      <Section title="Ledger postings">
        {v.entries.length === 0 ? <p className="text-sm text-muted">Memo voucher: no accounting entries (stock movement only).</p> : (
          <table className="tbl">
            <thead><tr><th>Account</th><th className="text-right">Debit</th><th className="text-right">Credit</th>{fine && <><th className="text-right">Fine Dr (g)</th><th className="text-right">Fine Cr (g)</th></>}<th>Narration</th></tr></thead>
            <tbody>
              {v.entries.map((e) => (
                <tr key={e.id}>
                  <td><Link className="hover:underline" href={`/erp/accounts/${e.accountId}`}>{e.account.name}</Link></td>
                  <td className="text-right">{n(e.debit) ? money(e.debit) : ""}</td>
                  <td className="text-right">{n(e.credit) ? money(e.credit) : ""}</td>
                  {fine && <><td className="text-right">{n(e.fineDebit) ? n(e.fineDebit).toFixed(3) : ""}</td><td className="text-right">{n(e.fineCredit) ? n(e.fineCredit).toFixed(3) : ""}</td></>}
                  <td className="text-muted">{e.narration}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="font-semibold"><td>Total</td><td className="text-right">{money(v.entries.reduce((s, e) => s + n(e.debit), 0))}</td><td className="text-right">{money(v.entries.reduce((s, e) => s + n(e.credit), 0))}</td>{fine && <td colSpan={2} />}<td /></tr></tfoot>
          </table>
        )}
      </Section>

      {v.status === "POSTED" && user.permissions.has("vouchers.cancel") && (
        <Section title="Cancel voucher">
          <ActionForm action={cancelVoucherAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="id" value={v.id} />
            <div className="flex-1"><label className="field-label">Reason</label><input name="reason" className="input" required /></div>
            <Submit className="btn-danger" confirm="Cancel this voucher? Stock and ledger effects are reversed.">Cancel voucher</Submit>
          </ActionForm>
        </Section>
      )}
    </div>
  );
}
