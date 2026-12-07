import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { n } from "@/lib/erp";
import { date } from "@/lib/format";
import { Pager } from "@/components/erp/pager";
import { pageArgs } from "@/lib/paging";
import { Badge, PageHeader } from "@/components/ui";

export const metadata = { title: "Job cards" };

export default async function JobCards({ searchParams }: PageProps<"/erp/job-cards">) {
  await requireStaff("production.manage");
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const pg = pageArgs(sp);
  const jWhere = status ? { status: status as never } : {};
  const [jobs, count] = await Promise.all([
    db.jobCard.findMany({ where: jWhere, include: { karigar: { select: { name: true } }, product: { select: { code: true, name: true } }, materials: true, receipts: true }, orderBy: { createdAt: "desc" }, skip: pg.skip, take: pg.take }),
    db.jobCard.count({ where: jWhere }),
  ]);
  const STATUSES = ["PLANNED", "MATERIAL_ISSUED", "IN_PROCESS", "RECEIVED", "COMPLETED", "CANCELLED"];
  return (
    <div className="space-y-6">
      <PageHeader title="Vendor job work" subtitle="Job cards issued to karigars: metal & stone issue, finished goods receipt, loss and labour." actions={<Link href="/erp/job-cards/new" className="btn-primary">New job card</Link>} />
      <div className="flex flex-wrap gap-1.5">
        <Link href="/erp/job-cards" className={`seg ${!status ? "seg-on" : ""}`}>All</Link>
        {STATUSES.map((s) => <Link key={s} href={`?status=${s}`} className={`seg ${status === s ? "seg-on" : ""}`}>{s.replace("_", " ").toLowerCase()}</Link>)}
      </div>
      <div className="card overflow-x-auto">
        <table className="tbl text-sm">
          <thead><tr><th>Job</th><th>Date</th><th>Karigar</th><th>Product</th><th>Purity</th><th className="text-right">Pcs</th><th className="text-right">Fine issued</th><th className="text-right">Fine recd</th><th className="text-right">Labour</th><th>Due</th><th>Status</th></tr></thead>
          <tbody>
            {jobs.map((j) => {
              const issued = j.materials.reduce((s, m) => s + (m.direction === "ISSUE" ? 1 : -1) * n(m.fineWeight), 0);
              const recd = j.receipts.reduce((s, r) => s + n(r.fineWeight), 0);
              return (
                <tr key={j.id}>
                  <td><Link href={`/erp/job-cards/${j.id}`} className="font-mono text-gold-700">{j.jobNo}</Link></td><td>{date(j.createdAt)}</td><td>{j.karigar.name}</td><td>{j.product?.name ?? "—"}</td><td>{j.purity}</td>
                  <td className="text-right">{j.receipts.reduce((s, r) => s + r.pcs, 0)}/{j.quantity}</td>
                  <td className="text-right tabular-nums">{issued.toFixed(3)}</td><td className="text-right tabular-nums">{recd.toFixed(3)}</td>
                  <td className="text-right">₹{j.receipts.reduce((s, r) => s + n(r.labourAmount), 0).toLocaleString("en-IN")}</td>
                  <td>{j.dueDate ? date(j.dueDate) : "—"}</td><td><Badge value={j.status} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pager page={pg.page} size={pg.size} total={count} params={sp} />
    </div>
  );
}
