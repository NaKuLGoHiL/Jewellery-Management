/** Server-side paging for ERP lists: ?page=N, fixed page size. */
export const PAGE_SIZE = 50;

export function pageArgs(sp: Record<string, string | string[] | undefined>, size = PAGE_SIZE) {
  const raw = typeof sp.page === "string" ? Number.parseInt(sp.page, 10) : 1;
  const page = Number.isFinite(raw) && raw > 0 ? raw : 1;
  return { page, size, skip: (page - 1) * size, take: size };
}
