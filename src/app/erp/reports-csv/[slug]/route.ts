import { getStaff } from "@/lib/auth";
import { company } from "@/lib/erp";
import { cell, parseFilters, reportBySlug } from "@/lib/reports";

export async function GET(req: Request, ctx: RouteContext<"/erp/reports-csv/[slug]">) {
  const { slug } = await ctx.params;
  const r = reportBySlug(slug);
  const user = await getStaff();
  if (!r || !user || !user.permissions.has(r.perm)) return new Response("Forbidden", { status: 403 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const res = await r.run(parseFilters(sp, (await company()).fyStart));
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = [res.columns.map((c) => esc(c.label)).join(","), ...res.rows.map((row) => res.columns.map((c) => esc(cell(row[c.key], c.fmt).replace(/,/g, c.fmt === "money" ? "" : ","))).join(","))];
  return new Response("﻿" + lines.join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${slug}.csv"` },
  });
}
