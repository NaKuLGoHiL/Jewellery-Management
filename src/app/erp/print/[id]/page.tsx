import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { VOUCHER_LABEL, company, inWords, n } from "@/lib/erp";
import { date } from "@/lib/format";
import { PrintButton } from "./print-button";

const f2 = (v: unknown) => n(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const f3 = (v: unknown) => (n(v) ? n(v).toFixed(3) : "");

/** Printable tax invoice / voucher (A4). */
export default async function PrintVoucher({ params }: PageProps<"/erp/print/[id]">) {
  await requireStaff("accounts.view");
  const { id } = await params;
  const [v, co] = await Promise.all([
    db.voucher.findUnique({ where: { id }, include: { account: true, location: true, items: { orderBy: { lineNo: "asc" } }, entries: { include: { account: true } }, settlements: true } }),
    company(),
  ]);
  if (!v) notFound();
  const title = v.type === "SALE" ? "TAX INVOICE" : v.type === "QUOTATION" ? "ESTIMATE / QUOTATION" : v.type === "ISSUE" && v.purpose === "APPROVAL" ? "APPROVAL MEMO" : v.type === "ISSUE" && v.purpose === "BRANCH" ? "DELIVERY CHALLAN (BRANCH TRANSFER)" : VOUCHER_LABEL[v.type].toUpperCase();
  const cash = v.account?.code === "CASH_CUSTOMER";
  const party = cash ? { name: v.partyName || "Cash Customer", address: "", gstin: "", phone: v.partyPhone } : { name: v.account?.printName || v.account?.name, address: [v.account?.address, v.account?.city, v.account?.stateName].filter(Boolean).join(", "), gstin: v.account?.gstin, phone: v.account?.mobile || v.account?.phone };
  const tot = (k: "pcs" | "grossWeight" | "netWeight" | "diamondCts" | "stoneCts" | "amount") => v.items.reduce((s, i) => s + n(i[k]), 0);
  const others = (i: (typeof v.items)[number]) => n(i.labourAmount) + n(i.otherCharges) + n(i.diamondValue) + n(i.stoneValue);

  return (
    <main className="mx-auto max-w-[210mm] bg-white p-8 text-[12px] text-black print:p-0">
      <div className="mb-4 flex justify-end print:hidden"><PrintButton /></div>
      <header className="flex items-start justify-between border-b-2 border-black pb-3">
        <div>
          <p className="font-serif text-2xl font-bold">{co.legalName ?? co.name}</p>
          <p>{co.address}</p>
          <p>GSTIN: {co.gstin} · PAN: {co.pan} · State: {co.stateName} ({co.stateCode})</p>
          {co.phone && <p>Tel: {co.phone}</p>}
        </div>
        <div className="text-right">
          <p className="text-lg font-bold underline">{title}</p>
          <p>No.: <b>{v.number}</b></p>
          <p>Date: {date(v.date)}</p>
          {v.status === "CANCELLED" && <p className="font-bold text-red-600">CANCELLED</p>}
        </div>
      </header>
      <section className="grid grid-cols-2 border-b border-black py-2">
        <div>
          <p className="font-semibold underline">{v.type.startsWith("PURCHASE") ? "Supplier" : "Customer"} name &amp; address</p>
          <p className="font-semibold">{party.name}</p>
          {party.address && <p>{party.address}</p>}
          {party.phone && <p>Tel: {party.phone}</p>}
          {party.gstin && <p>GSTIN: {party.gstin}</p>}
        </div>
        <div className="text-right">
          {v.billNo && <p>Supplier bill: {v.billNo}</p>}
          {v.dueDate && <p>Due: {date(v.dueDate)}</p>}
          <p>Place of supply: {v.interState ? v.account?.stateName ?? "Other state" : co.stateName}</p>
          <p>Goods sold &amp; delivered from {v.location?.name ?? co.stateName}</p>
        </div>
      </section>

      {v.items.length > 0 ? (
        <table className="mt-2 w-full border-collapse [&_td]:border [&_td]:border-black [&_td]:px-1.5 [&_td]:py-1 [&_th]:border [&_th]:border-black [&_th]:px-1.5 [&_th]:py-1">
          <thead><tr><th>Description of goods</th><th>HSN</th><th>Pc</th><th>Gross Wt</th><th>Net Wt</th><th>Diamond CTS</th><th>Stone CTS</th><th>Rate</th><th>Others</th><th>Amount (₹)</th></tr></thead>
          <tbody>
            {v.items.map((i) => (
              <tr key={i.id}>
                <td>{i.purity} {i.description}</td><td>{i.hsn ?? "7113"}</td><td className="text-right">{i.pcs}</td>
                <td className="text-right">{f3(i.grossWeight)}</td><td className="text-right">{f3(i.netWeight)}</td>
                <td className="text-right">{f3(i.diamondCts)}</td><td className="text-right">{f3(i.stoneCts)}</td>
                <td className="text-right">{n(i.metalRate) ? f2(i.metalRate) : ""}</td><td className="text-right">{f2(others(i))}</td>
                <td className="text-right">{f2(i.amount)}</td>
              </tr>
            ))}
            <tr className="font-bold"><td>TOTAL</td><td /><td className="text-right">{tot("pcs")}</td><td className="text-right">{f3(tot("grossWeight"))}</td><td className="text-right">{f3(tot("netWeight"))}</td><td className="text-right">{f3(tot("diamondCts"))}</td><td className="text-right">{f3(tot("stoneCts"))}</td><td /><td /><td className="text-right">{f2(tot("amount"))}</td></tr>
            {n(v.discount) > 0 && <tr><td colSpan={9} className="text-right">Less: discount</td><td className="text-right">-{f2(v.discount)}</td></tr>}
            {n(v.cgst) > 0 && <tr><td colSpan={9} className="text-right">CGST 1.50%</td><td className="text-right">{f2(v.cgst)}</td></tr>}
            {n(v.sgst) > 0 && <tr><td colSpan={9} className="text-right">SGST 1.50%</td><td className="text-right">{f2(v.sgst)}</td></tr>}
            {n(v.igst) > 0 && <tr><td colSpan={9} className="text-right">IGST 3.00%</td><td className="text-right">{f2(v.igst)}</td></tr>}
            {n(v.tcs) > 0 && <tr><td colSpan={9} className="text-right">TCS</td><td className="text-right">{f2(v.tcs)}</td></tr>}
            {n(v.roundOff) !== 0 && <tr><td colSpan={9} className="text-right">Round off</td><td className="text-right">{f2(v.roundOff)}</td></tr>}
            <tr className="font-bold"><td colSpan={9}>{inWords(n(v.total))}<span className="float-right">Total</span></td><td className="text-right">{f2(v.total)}</td></tr>
            {n(v.settled) > 0 && <tr><td colSpan={9} className="text-right">Received ({v.settlements.map((s) => s.mode).join(", ")})</td><td className="text-right">{f2(v.settled)}</td></tr>}
            {n(v.settled) > 0 && <tr className="font-bold"><td colSpan={9} className="text-right">Balance amount</td><td className="text-right">{f2(n(v.total) - n(v.settled))}</td></tr>}
          </tbody>
        </table>
      ) : (
        <table className="mt-2 w-full border-collapse [&_td]:border [&_td]:border-black [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-black [&_th]:px-2">
          <thead><tr><th>Account</th><th>Narration</th><th>Debit</th><th>Credit</th></tr></thead>
          <tbody>{v.entries.map((e) => <tr key={e.id}><td>{e.account.name}</td><td>{e.narration}</td><td className="text-right">{n(e.debit) ? f2(e.debit) : ""}</td><td className="text-right">{n(e.credit) ? f2(e.credit) : ""}</td></tr>)}
            <tr className="font-bold"><td colSpan={2}>{inWords(n(v.total))}</td><td className="text-right">{f2(v.total)}</td><td className="text-right">{f2(v.total)}</td></tr></tbody>
        </table>
      )}
      {v.narration && <p className="mt-2">Narration: {v.narration}</p>}
      <section className="mt-3 grid grid-cols-2 gap-4 border-t border-black pt-2">
        <div><p className="font-semibold">Declaration</p><p className="text-[10px]">{co.declaration}</p></div>
        <div className="text-right"><p>Certified that the particulars given above are true and correct.</p><p className="mt-10 font-semibold">For {co.legalName ?? co.name}</p><p>Authorised signatory</p></div>
      </section>
    </main>
  );
}
