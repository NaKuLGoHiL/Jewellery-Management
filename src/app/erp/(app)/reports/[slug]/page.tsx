import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { company } from "@/lib/erp";
import { cell, parseFilters, reportBySlug } from "@/lib/reports";
import { Empty, PageHeader } from "@/components/ui";

export default async function ReportPage({ params, searchParams }: PageProps<"/erp/reports/[slug]">) {
  const { slug } = await params;
  const r = reportBySlug(slug);
  if (!r) notFound();
  await requireStaff(r.perm);
  const sp = await searchParams;
  const co = await company();
  const f = parseFilters(sp, co.fyStart);
  const [res, locations] = await Promise.all([r.run(f), db.location.findMany({ orderBy: { name: "asc" } })]);
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => typeof v === "string") as [string, string][]).toString();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const linkKey =
    res.columns.find((c) => ["number", "no", "tag", "job", "code"].includes(c.key))?.key ??
    res.columns.find((c) => ["party", "account", "customer", "karigar"].includes(c.key))?.key;

  return (
    <div>
      <PageHeader title={r.title} subtitle={r.desc} back={{ href: "/erp/reports", label: "Reports" }}
        actions={<a href={`/erp/reports-csv/${slug}?${qs}`} className="btn-outline">Export CSV</a>} />
      <form className="mb-4 flex flex-wrap items-end gap-2">
        <div><label className="field-label">From</label><input type="date" name="from" defaultValue={iso(f.from)} className="input" /></div>
        <div><label className="field-label">To</label><input type="date" name="to" defaultValue={iso(f.to)} className="input" /></div>
        <div><label className="field-label">Site</label><select name="site" defaultValue={f.locationId ?? ""} className="input"><option value="">All sites</option>{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
        <div><label className="field-label">Search</label><input name="q" defaultValue={f.q ?? ""} className="input" /></div>
        <button className="btn-primary">Run</button>
      </form>
      {res.note && <p className="mb-3 rounded-md bg-cream px-3 py-2 text-sm">{res.note}</p>}
      {res.rows.length === 0 ? <Empty>No data for these filters.</Empty> : (
        <div className="card overflow-x-auto">
          <table className="tbl text-sm">
            <thead><tr>{res.columns.map((c) => <th key={c.key} className={c.align === "right" ? "text-right" : ""}>{c.label}</th>)}</tr></thead>
            <tbody>
              {res.rows.map((row, i) => (
                <tr key={i}>
                  {res.columns.map((c) => (
                    <td key={c.key} className={c.align === "right" ? "text-right tabular-nums" : ""}>
                      {row._href && c.key === linkKey ? <Link className="text-gold-700 hover:underline" href={String(row._href)}>{cell(row[c.key], c.fmt)}</Link> : cell(row[c.key], c.fmt)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {res.totals && (
              <tfoot><tr className="font-semibold">{res.columns.map((c, i) => <td key={c.key} className={c.align === "right" ? "text-right tabular-nums" : ""}>{i === 0 ? "Total" : c.key in res.totals! ? cell(res.totals![c.key], c.fmt === "date" ? undefined : c.fmt) : ""}</td>)}</tr></tfoot>
            )}
          </table>
        </div>
      )}
      <p className="mt-2 text-xs text-muted">{res.rows.length} rows</p>
    </div>
  );
}
