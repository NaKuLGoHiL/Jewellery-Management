import Link from "next/link";
import type { Prisma, VoucherType } from "@prisma/client";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { VOUCHER_LABEL, n } from "@/lib/erp";
import { date, money } from "@/lib/format";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { Pager } from "@/components/erp/pager";
import { pageArgs } from "@/lib/paging";

export const metadata = { title: "Vouchers" };

export default async function Vouchers({ searchParams }: PageProps<"/erp/vouchers">) {
  const user = await requireStaff("accounts.view");
  const sp = await searchParams;
  const type = typeof sp.type === "string" && sp.type in VOUCHER_LABEL ? (sp.type as VoucherType) : undefined;
  const from = typeof sp.from === "string" && sp.from ? new Date(sp.from) : undefined;
  const to = typeof sp.to === "string" && sp.to ? new Date(`${sp.to}T23:59:59`) : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const where: Prisma.VoucherWhereInput = {
    ...(type && { type }),
    ...((from || to) && { date: { gte: from, lte: to } }),
    ...(q && { OR: [{ number: { contains: q, mode: "insensitive" } }, { account: { name: { contains: q, mode: "insensitive" } } }, { partyName: { contains: q, mode: "insensitive" } }, { billNo: { contains: q, mode: "insensitive" } }] }),
  };
  const pg = pageArgs(sp);
  const [vouchers, count, sum] = await Promise.all([
    db.voucher.findMany({
      where,
      select: {
        id: true, number: true, date: true, type: true, purpose: true, partyName: true, total: true, status: true,
        account: { select: { name: true, code: true } },
        location: { select: { name: true } },
        _count: { select: { items: true } },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      skip: pg.skip,
      take: pg.take,
    }),
    db.voucher.count({ where }),
    db.voucher.aggregate({ where: { ...where, status: "POSTED" }, _sum: { total: true } }),
  ]);
  const total = n(sum._sum.total ?? 0);
  const canCreate = user.permissions.has("vouchers.create");

  return (
    <div>
      <PageHeader
        title={type ? `${VOUCHER_LABEL[type]} register` : "All vouchers"}
        subtitle="Every transaction posts to stock and the ledgers in one step."
        actions={canCreate && <Link href={`/erp/vouchers/new?type=${type ?? "SALE"}`} className="btn-primary">New {type ? VOUCHER_LABEL[type] : "voucher"}</Link>}
      />
      <div className="mb-4 flex flex-wrap gap-1.5">
        <Link href="/erp/vouchers" className={`seg ${!type ? "seg-on" : ""}`}>All</Link>
        {(Object.keys(VOUCHER_LABEL) as VoucherType[]).map((t) => (
          <Link key={t} href={`/erp/vouchers?type=${t}`} className={`seg ${type === t ? "seg-on" : ""}`}>{VOUCHER_LABEL[t]}</Link>
        ))}
      </div>
      <form className="mb-4 flex flex-wrap items-end gap-2">
        {type && <input type="hidden" name="type" value={type} />}
        <div><label className="field-label">From</label><input type="date" name="from" defaultValue={typeof sp.from === "string" ? sp.from : ""} className="input" /></div>
        <div><label className="field-label">To</label><input type="date" name="to" defaultValue={typeof sp.to === "string" ? sp.to : ""} className="input" /></div>
        <div className="flex-1"><label className="field-label">Search</label><input name="q" defaultValue={q} placeholder="Voucher no, party, bill no" className="input" /></div>
        <button className="btn-outline">Filter</button>
      </form>
      {vouchers.length === 0 ? (
        <Empty>No vouchers yet.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Date</th><th>No.</th><th>Type</th><th>Party</th><th>Site</th><th className="text-right">Lines</th><th className="text-right">Amount</th><th>Status</th></tr></thead>
            <tbody>
              {vouchers.map((v) => (
                <tr key={v.id}>
                  <td>{date(v.date)}</td>
                  <td><Link className="font-mono text-gold-700 hover:underline" href={`/erp/vouchers/${v.id}`}>{v.number}</Link></td>
                  <td>{VOUCHER_LABEL[v.type]}{v.purpose !== "GENERAL" && <span className="text-xs text-muted"> · {v.purpose.replace("_", " ").toLowerCase()}</span>}</td>
                  <td>{v.partyName && v.account?.code === "CASH_CUSTOMER" ? v.partyName : v.account?.name ?? "—"}</td>
                  <td>{v.location?.name ?? "—"}</td>
                  <td className="text-right">{v._count.items || "—"}</td>
                  <td className="text-right">{money(v.total)}</td>
                  <td><Badge value={v.status === "CANCELLED" ? "CANCELLED" : "POSTED"} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="font-semibold"><td colSpan={6}>Total posted (all {count.toLocaleString("en-IN")} matching)</td><td className="text-right">{money(total)}</td><td /></tr></tfoot>
          </table>
        </div>
      )}
      <Pager page={pg.page} size={pg.size} total={count} params={sp} />
    </div>
  );
}
