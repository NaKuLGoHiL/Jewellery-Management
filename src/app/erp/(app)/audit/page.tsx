import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Audit Log" };

const PAGE = 50;

export default async function AuditPage(props: PageProps<"/erp/audit">) {
  await requireStaff("audit.view");
  const sp = await props.searchParams;
  const tab = sp.tab === "logins" ? "logins" : "audit";
  const q = typeof sp.q === "string" ? sp.q : "";
  const page = Math.max(1, Number(sp.page) || 1);

  const tabs = (
    <div className="mb-4 flex gap-2">
      <Link href="/erp/audit" className={tab === "audit" ? "btn-primary btn-sm" : "btn-outline btn-sm"}>Activity</Link>
      <Link href="/erp/audit?tab=logins" className={tab === "logins" ? "btn-primary btn-sm" : "btn-outline btn-sm"}>Login history</Link>
    </div>
  );

  if (tab === "logins") {
    const logins = await db.loginHistory.findMany({
      orderBy: { createdAt: "desc" },
      take: PAGE,
      skip: (page - 1) * PAGE,
    });
    return (
      <>
        <PageHeader title="Audit Log" subtitle="Who did what, and when." />
        {tabs}
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>When</th><th>Email</th><th>Result</th><th>IP</th><th>Device</th></tr></thead>
            <tbody>
              {logins.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap">{dateTime(l.createdAt)}</td>
                  <td>{l.email}</td>
                  <td>{l.success ? <span className="text-emerald-700">Success</span> : <span className="text-red-700">Failed</span>}</td>
                  <td className="text-xs">{l.ip ?? "—"}</td>
                  <td className="max-w-xs truncate text-xs text-muted">{l.userAgent}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  const where = q
    ? { OR: [{ action: { contains: q, mode: "insensitive" as const } }, { entity: { contains: q, mode: "insensitive" as const } }] }
    : {};
  const [logs, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: PAGE,
      skip: (page - 1) * PAGE,
    }),
    db.auditLog.count({ where }),
  ]);

  return (
    <>
      <PageHeader title="Audit Log" subtitle="Who did what, and when." />
      {tabs}
      <form className="mb-4 flex gap-2">
        <input name="q" defaultValue={q} placeholder="Filter by action or entity…" className="input max-w-xs" />
        <button className="btn-outline">Filter</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>When</th><th>User</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap">{dateTime(l.createdAt)}</td>
                <td>{l.user?.name ?? "System / customer"}</td>
                <td className="font-mono text-xs">{l.action}</td>
                <td className="text-xs">{l.entity}</td>
                <td className="max-w-md truncate font-mono text-[11px] text-muted">
                  {l.details ? JSON.stringify(l.details) : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-between text-sm text-muted">
        <span>{total} entries</span>
        <div className="flex gap-2">
          {page > 1 && <Link className="btn-outline btn-sm" href={`?q=${q}&page=${page - 1}`}>Previous</Link>}
          {page * PAGE < total && <Link className="btn-outline btn-sm" href={`?q=${q}&page=${page + 1}`}>Next</Link>}
        </div>
      </div>
    </>
  );
}
