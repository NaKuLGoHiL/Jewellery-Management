import Link from "next/link";
import { Search, X } from "lucide-react";

export type FilterOption = { value: string; label: string; count?: number };
export type FilterGroup = { param: string; options: FilterOption[]; allLabel?: string };

type Params = Record<string, string | string[] | undefined>;

function hrefWith(base: string, params: Params, changes: Record<string, string | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === "string" && v) sp.set(k, v);
  }
  for (const [k, v] of Object.entries(changes)) {
    if (v) sp.set(k, v);
    else sp.delete(k);
  }
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}

/**
 * URL-driven filters: segmented controls for each group plus an optional search box.
 * Works in server components; filters are plain links and the search is a GET form.
 */
export function FilterBar({
  base,
  params,
  groups = [],
  search,
  children,
}: {
  base: string;
  params: Params;
  groups?: FilterGroup[];
  search?: { param?: string; placeholder?: string };
  children?: React.ReactNode;
}) {
  const searchParam = search?.param ?? "q";
  const active = groups.some((g) => typeof params[g.param] === "string" && params[g.param]) ||
    (search && typeof params[searchParam] === "string" && params[searchParam]);

  return (
    <div className="mb-5 flex flex-wrap items-center gap-2">
      {groups.map((g) => {
        const current = typeof params[g.param] === "string" ? (params[g.param] as string) : "";
        const opts: FilterOption[] = [{ value: "", label: g.allLabel ?? "All" }, ...g.options];
        return (
          <div key={g.param} role="group" className="inline-flex max-w-full gap-1.5 overflow-x-auto">
            {opts.map((o) => {
              const on = o.value === current;
              return (
                <Link
                  key={o.value || "all"}
                  href={hrefWith(base, params, { [g.param]: o.value || undefined })}
                  aria-current={on ? "page" : undefined}
                  className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
                    on
                      ? "bg-[var(--erp-primary-soft)] text-[var(--erp-primary-strong)]"
                      : "border border-[var(--erp-line)] bg-[var(--erp-surface)] text-stone-600 hover:border-stone-300 hover:text-stone-900"
                  }`}
                >
                  {o.label}
                  {o.count !== undefined && (
                    <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${on ? "bg-white/70" : "bg-stone-100 text-stone-500"}`}>{o.count}</span>
                  )}
                </Link>
              );
            })}
          </div>
        );
      })}

      {search && (
        <form action={base} className="relative ml-auto w-full sm:w-64">
          {groups.map((g) =>
            typeof params[g.param] === "string" && params[g.param] ? (
              <input key={g.param} type="hidden" name={g.param} value={params[g.param] as string} />
            ) : null,
          )}
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone-400" aria-hidden />
          <input
            name={searchParam}
            defaultValue={typeof params[searchParam] === "string" ? (params[searchParam] as string) : ""}
            placeholder={search.placeholder ?? "Search…"}
            aria-label={search.placeholder ?? "Search"}
            className="input pl-9"
          />
        </form>
      )}

      {children}

      {active && (
        <Link href={base} className="btn btn-sm text-stone-500 hover:bg-[var(--erp-surface)] hover:text-stone-900">
          <X size={14} aria-hidden /> Reset
        </Link>
      )}
    </div>
  );
}
