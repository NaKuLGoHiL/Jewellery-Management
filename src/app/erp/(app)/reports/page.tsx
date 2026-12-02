import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { REPORTS } from "@/lib/reports";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Reports" };

export default async function ReportsHub() {
  const user = await requireStaff("reports.view");
  const visible = REPORTS.filter((r) => user.permissions.has(r.perm));
  const groups = [...new Set(visible.map((r) => r.group))];
  const extra = [
    { href: "/erp/tag-stock", title: "Tag stock", desc: "Live stock summary with Jwelly-style filters", group: "Stock" },
    { href: "/erp/tag-query", title: "Tag query", desc: "Full history of one tag", group: "Stock" },
    { href: "/erp/bank-reconciliation", title: "Bank reconciliation", desc: "Match bank entries with the statement", group: "Finance" },
    { href: "/erp/reorder", title: "Re-order level", desc: "Categories below minimum stock", group: "Stock" },
  ];
  return (
    <div>
      <PageHeader title="Reports" subtitle="Every report can be filtered by date and site and exported to CSV / Excel." />
      <div className="grid gap-6 lg:grid-cols-2">
        {groups.map((g) => (
          <section key={g} className="card p-4">
            <h2 className="mb-3 font-serif text-xl font-semibold">{g}</h2>
            <ul className="stagger divide-y divide-line">
              {extra.filter((e) => e.group === g).map((e) => (
                <li key={e.href}><Link href={e.href} className="group flex justify-between gap-4 py-2"><span className="font-medium group-hover:text-gold-700">{e.title}</span><span className="text-right text-xs text-muted">{e.desc}</span></Link></li>
              ))}
              {visible.filter((r) => r.group === g).map((r) => (
                <li key={r.slug}><Link href={`/erp/reports/${r.slug}`} className="group flex justify-between gap-4 py-2"><span className="font-medium group-hover:text-gold-700">{r.title}</span><span className="text-right text-xs text-muted">{r.desc}</span></Link></li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
