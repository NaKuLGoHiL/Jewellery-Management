import type { VoucherType } from "@prisma/client";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { VOUCHER_LABEL, n } from "@/lib/erp";
import { editorOptions } from "@/lib/erp-options";
import { currentRates } from "@/lib/pricing";
import { lineForTag } from "@/lib/tag-line";
import { emptyLine, type ItemLine, type VoucherInput } from "@/lib/voucher-calc";
import { PageHeader } from "@/components/ui";
import { BhavBanner } from "@/components/erp/bhav-banner";
import { VoucherEditor } from "@/components/voucher-editor";

export const metadata = { title: "New voucher" };

/**
 * ?type=SALE&purpose=… — blank voucher
 * ?from=<voucherId>    — convert a quotation / approval memo (copies party + lines)
 * ?order=<salesOrder>  — bill a sales order (allocated tags, party, order link)
 * ?account=<accountId> — start with this party (from a customer / supplier page)
 */
export default async function NewVoucher({ searchParams }: PageProps<"/erp/vouchers/new">) {
  const user = await requireStaff("vouchers.create");
  const sp = await searchParams;
  const type = String(sp.type ?? "SALE") as VoucherType;
  if (!(type in VOUCHER_LABEL)) notFound();
  const opts = await editorOptions(type);
  const title = VOUCHER_LABEL[type];
  let initial: Partial<VoucherInput> | undefined = typeof sp.purpose === "string" ? { purpose: sp.purpose } : undefined;
  let note: string | null = null;

  if (typeof sp.from === "string") {
    const src = await db.voucher.findUnique({ where: { id: sp.from }, include: { items: true } });
    if (src) {
      const rates = await currentRates();
      const items: ItemLine[] = [];
      for (const i of src.items.filter((i) => i.lineStatus === "OPEN" || src.type === "QUOTATION")) {
        const fresh = i.itemId ? (await db.inventoryItem.findUnique({ where: { id: i.itemId } }))?.tagNumber : null;
        const t = fresh ? await lineForTag(fresh, rates) : null;
        items.push(t?.line ?? { ...emptyLine(), description: i.description, purity: i.purity, pcs: i.pcs, grossWeight: n(i.grossWeight), netWeight: n(i.netWeight), touch: n(i.touch), diamondCts: n(i.diamondCts), metalRate: n(i.metalRate), labourRate: n(i.labourRate), labourOn: i.labourOn as ItemLine["labourOn"], diamondRate: n(i.diamondRate), stoneValue: n(i.stoneValue) });
      }
      initial = { accountId: src.accountId, partyName: src.partyName, partyPhone: src.partyPhone, refVoucherId: src.id, items, narration: `Against ${src.number}` };
      note = `Prefilled from ${src.number}. Rates refreshed to today's board rate.`;
    }
  }
  if (typeof sp.order === "string") {
    const so = await db.salesOrder.findUnique({ where: { id: sp.order }, include: { items: true } });
    if (so) {
      const rates = await currentRates();
      const items: ItemLine[] = [];
      for (const i of so.items) {
        const tag = i.inventoryItemId ? (await db.inventoryItem.findUnique({ where: { id: i.inventoryItemId } }))?.tagNumber : null;
        const t = tag ? await lineForTag(tag, rates) : null;
        const line = t?.line ?? { ...emptyLine(), description: i.description, purity: i.purity, pcs: i.pcs, grossWeight: n(i.grossWeight), netWeight: n(i.netWeight), diamondCts: n(i.diamondCts), metalRate: n(i.rate), labourRate: n(i.labour), labourOn: "WT" as const };
        if (so.rateFixed && so.fixedRate) line.metalRate = n(so.fixedRate);
        items.push(line);
      }
      initial = { accountId: so.accountId, salesOrderId: so.id, locationId: so.locationId, rateFixed: so.rateFixed, items, narration: `Against order ${so.orderNo}${so.poReference ? ` / PO ${so.poReference}` : ""}` };
      note = `Billing order ${so.orderNo}. Advance of ₹${n(so.advance).toLocaleString("en-IN")} is already on the customer's account and will offset this bill.${so.rateFixed ? " Booked rate applied." : ""}`;
    }
  }
  if (typeof sp.account === "string" && !initial?.accountId) initial = { ...initial, accountId: sp.account };
  const party = initial?.accountId
    ? await db.account.findUnique({ where: { id: initial.accountId }, select: { id: true, name: true, stateCode: true, tcsPct: true, discountPct: true } })
    : null;
  return (
    <div>
      <PageHeader title={title} subtitle="Scan a tag or pick a material on each line; totals, GST and postings are calculated on save." back={{ href: `/erp/vouchers?type=${type}`, label: `${title} register` }} />
      {["SALE", "QUOTATION", "PURCHASE"].includes(type) && <BhavBanner />}
      {note && <p className="mb-4 rounded-md bg-gold-50 px-3 py-2 text-sm text-gold-800">{note}</p>}
      <VoucherEditor type={type} title={title} {...opts} defaultLocationId={user.locationId} initial={initial}
        initialParty={party ? { id: party.id, label: party.name, stateCode: party.stateCode, tcsPct: n(party.tcsPct), discountPct: n(party.discountPct) } : null} />
    </div>
  );
}
