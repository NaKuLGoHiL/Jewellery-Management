import Link from "next/link";
import type { VoucherType } from "@prisma/client";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { VOUCHER_LABEL } from "@/lib/erp";
import { money } from "@/lib/format";
import { ActionForm, Submit } from "@/components/action-form";
import { CountUp } from "@/components/motion";
import { PageHeader, Section } from "@/components/ui";
import { closeDay } from "./actions";
import { dailySummary } from "./summary";

export const metadata = { title: "Daily entry" };

const TILES: { type: VoucherType; key: string; purpose?: string }[] = [
  { type: "RECEIPT", key: "1" }, { type: "PAYMENT", key: "2" }, { type: "SALE", key: "3" }, { type: "PURCHASE", key: "4" },
  { type: "SALE_RETURN", key: "5" }, { type: "PURCHASE_RETURN", key: "6" }, { type: "JOURNAL", key: "7" }, { type: "CONTRA", key: "8" },
  { type: "ISSUE", key: "9" }, { type: "RECEIVE", key: "0" },
];
const SIDE: { href: string; label: string }[] = [
  { href: "/erp/vouchers/new?type=QUOTATION", label: "Quotation" },
  { href: "/erp/vouchers/new?type=CREDIT_NOTE", label: "Credit note" },
  { href: "/erp/vouchers/new?type=DEBIT_NOTE", label: "Debit note" },
  { href: "/erp/vouchers/new?type=EXPENSE", label: "Expense" },
  { href: "/erp/job-cards/new", label: "Job order" },
  { href: "/erp/vouchers/new?type=STOCK_TRANSFER", label: "Stock transfer" },
  { href: "/erp/vouchers/new?type=STOCK_JOURNAL", label: "Stock journal" },
  { href: "/erp/sales-orders/new", label: "+ Order" },
  { href: "/erp/repairs/new", label: "− Repair" },
  { href: "/erp/inward", label: "Tag generation (inward)" },
];

export default async function Daily({ searchParams }: PageProps<"/erp/daily">) {
  const user = await requireStaff("store.dayclose");
  const sp = await searchParams;
  const locations = await db.location.findMany({ where: { active: true }, orderBy: { name: "asc" } });
  const locationId = (typeof sp.site === "string" && sp.site) || user.locationId || locations[0].id;
  const dayStr = typeof sp.date === "string" && sp.date ? sp.date : new Date().toISOString().slice(0, 10);
  const day = new Date(`${dayStr}T12:00:00`);
  const s = await dailySummary(locationId, day);
  const closed = await db.dayClose.findUnique({ where: { locationId_date: { locationId, date: new Date(`${dayStr}T00:00:00Z`) } } });
  const shift = (d: number) => new Date(day.getTime() + d * 86400_000).toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Daily transactions"
        subtitle={`As on ${day.toLocaleDateString("en-IN", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}`}
        actions={<><Link href={`?site=${locationId}&date=${shift(-1)}`} className="btn-outline btn-sm">← Prev date</Link><Link href={`?site=${locationId}&date=${shift(1)}`} className="btn-outline btn-sm">Next date →</Link></>}
      />
      <form className="flex flex-wrap items-end gap-2">
        <div><label className="field-label">Site</label><select name="site" defaultValue={locationId} className="input">{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
        <div><label className="field-label">Date</label><input type="date" name="date" defaultValue={dayStr} className="input" /></div>
        <button className="btn-outline">Go</button>
      </form>
      <div className="grid gap-5 lg:grid-cols-[1fr_260px]">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between rounded-lg bg-cream px-4 py-3"><span className="font-medium">Opening cash</span><span className="text-xl font-semibold"><CountUp value={money(s.openingCash)} /></span></div>
          <div className="stagger grid gap-3 sm:grid-cols-2">
            {TILES.map((t) => (
              <Link key={t.type} href={`/erp/vouchers/new?type=${t.type}`} className="lift group flex items-center justify-between rounded-lg border border-line bg-white px-4 py-3">
                <span><span className="mr-1 font-mono text-gold-700">{t.key}.</span> <span className="font-medium group-hover:text-gold-700">{VOUCHER_LABEL[t.type]}</span>{s.counts[t.type] ? <span className="ml-2 text-xs text-muted">({s.counts[t.type]})</span> : null}</span>
                <span className="tabular-nums">{money(s.byType[t.type] ?? 0)}</span>
              </Link>
            ))}
          </div>
          <div className="mt-4 grid gap-2 rounded-lg bg-cream px-4 py-3 text-sm sm:grid-cols-3">
            <span>Cash in: <b>{money(s.cashIn)}</b></span>
            <span>Cash out: <b>{money(s.cashOut)}</b></span>
            <span className="sm:text-right">Closing cash: <b className="text-lg">{money(s.closingCash)}</b></span>
          </div>
        </div>
        <div className="card stagger flex flex-col gap-1.5 p-3">
          {SIDE.map((x) => <Link key={x.href} href={x.href} className="rounded-md bg-stone-50 px-3 py-2 text-center text-sm font-medium hover:bg-gold-50 hover:text-gold-700">{x.label}</Link>)}
        </div>
      </div>
      <Section title="Day close">
        {closed ? (
          <p className="text-sm">Closed by {closed.closedBy}: system cash {money(closed.closingCash)}, counted {money(closed.countedCash)}{Math.abs(Number(closed.countedCash) - Number(closed.closingCash)) > 0.5 && <b className="text-red-700"> · difference {money(Number(closed.countedCash) - Number(closed.closingCash))}</b>}. No more vouchers can be entered for this date at this site.</p>
        ) : (
          <ActionForm action={closeDay} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="locationId" value={locationId} />
            <input type="hidden" name="date" value={dayStr} />
            <div><label className="field-label">Cash counted in drawer</label><input name="countedCash" type="number" step="0.01" defaultValue={s.closingCash} className="input" /></div>
            <Submit confirm="Close the day? Vouchers for this date will be locked for this site.">Close day</Submit>
          </ActionForm>
        )}
      </Section>
    </div>
  );
}
