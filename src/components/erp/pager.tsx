import Link from "next/link";

/** Prev / next links for a server-paged list; keeps every other query parameter. */
export function Pager({
  page,
  size,
  total,
  params,
}: {
  page: number;
  size: number;
  total: number;
  /** Current search params (page is replaced). */
  params: Record<string, string | string[] | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (total === 0) return null;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (typeof v === "string" && v && k !== "page") q.set(k, v);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `?${s}` : "?";
  };
  const from = (page - 1) * size + 1;
  const to = Math.min(total, page * size);
  return (
    <nav aria-label="Pages" className="mt-3 flex items-center justify-between text-[13px] text-muted">
      <span>
        {from.toLocaleString("en-IN")}–{to.toLocaleString("en-IN")} of {total.toLocaleString("en-IN")}
      </span>
      <span className="flex gap-1.5">
        {page > 1 ? <Link href={href(page - 1)} className="btn-outline btn-sm" rel="prev">Previous</Link> : <span className="btn-outline btn-sm opacity-50">Previous</span>}
        <span className="px-2 py-1">Page {page} of {pages}</span>
        {page < pages ? <Link href={href(page + 1)} className="btn-outline btn-sm" rel="next">Next</Link> : <span className="btn-outline btn-sm opacity-50">Next</span>}
      </span>
    </nav>
  );
}
