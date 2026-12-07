import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";

/** Global search from the top bar: a tag number opens Tag Query, a voucher number opens Vouchers, anything else searches Accounts. */
export default async function Search({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  if (!q) redirect("/erp");
  const [tag, voucher] = await Promise.all([
    db.inventoryItem.findUnique({ where: { tagNumber: q.toUpperCase() }, select: { id: true } }),
    db.voucher.findFirst({ where: { number: { equals: q, mode: "insensitive" } }, select: { id: true } }),
  ]);
  if (tag) redirect(`/erp/tag-query?tag=${encodeURIComponent(q.toUpperCase())}`);
  if (voucher) redirect(`/erp/vouchers?q=${encodeURIComponent(q)}`);
  redirect(`/erp/accounts?q=${encodeURIComponent(q)}`);
}
