import Link from "next/link";
import { Badge, EmptyState } from "@/components/ui";
import { date, grams, money } from "@/lib/format";

export type ColumnFormat = "money" | "weight" | "date" | "badge" | "number" | "text";

export type Column<T> = {
  key: string;
  header: React.ReactNode;
  /** Value accessor; defaults to row[key]. */
  value?: (row: T) => unknown;
  /** Custom cell renderer (wins over format). */
  cell?: (row: T) => React.ReactNode;
  format?: ColumnFormat;
  align?: "left" | "right" | "center";
  /** Allow the cell to wrap (descriptions, notes). */
  wrap?: boolean;
  className?: string;
};

function render(format: ColumnFormat | undefined, v: unknown): React.ReactNode {
  if (v === null || v === undefined || v === "") return <span className="text-stone-400">—</span>;
  switch (format) {
    case "money":
      return money(v);
    case "weight":
      return grams(v);
    case "date":
      return date(v as Date | string);
    case "badge":
      return <Badge value={String(v)} />;
    case "number":
      return Number(v).toLocaleString("en-IN");
    default:
      return v as React.ReactNode;
  }
}

const NUMERIC: ColumnFormat[] = ["money", "weight", "number"];

/** Consistent table: typed columns, numeric right-alignment, empty state, totals row, optional row links. */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  rowHref,
  empty = "Nothing here yet.",
  emptyAction,
  totals,
  caption,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** First column links to this URL. */
  rowHref?: (row: T) => string;
  empty?: React.ReactNode;
  emptyAction?: React.ReactNode;
  /** Values for a totals footer, keyed by column key. */
  totals?: Record<string, React.ReactNode>;
  caption?: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="card">
        <EmptyState action={emptyAction}>{empty}</EmptyState>
      </div>
    );
  }
  const alignOf = (c: Column<T>) => c.align ?? (c.format && NUMERIC.includes(c.format) ? "right" : "left");
  const alignClass = { left: "text-left", right: "text-right", center: "text-center" };

  return (
    <div className="card overflow-x-auto p-2">
      <table className="tbl">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={alignClass[alignOf(c)]}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((c, i) => {
                const raw = c.value ? c.value(row) : (row as Record<string, unknown>)[c.key];
                let content = c.cell ? c.cell(row) : render(c.format, raw);
                if (i === 0 && rowHref) {
                  content = (
                    <Link href={rowHref(row)} className="font-semibold text-[var(--erp-primary)] hover:underline">
                      {content}
                    </Link>
                  );
                }
                return (
                  <td
                    key={c.key}
                    className={`${alignClass[alignOf(c)]} ${c.wrap ? "text-xs" : ""} ${c.className ?? ""}`}
                  >
                    {content}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        {totals && (
          <tfoot>
            <tr>
              {columns.map((c, i) => (
                <td key={c.key} className={alignClass[alignOf(c)]}>
                  {totals[c.key] ?? (i === 0 ? "Total" : "")}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
