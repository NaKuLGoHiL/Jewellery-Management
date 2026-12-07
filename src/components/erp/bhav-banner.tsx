import Link from "next/link";
import { db } from "@/lib/db";

const istDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** Shown on rate-driven forms (sale, order, exchange) until today's metal rate has been entered. */
export async function BhavBanner() {
  const last = await db.metalRate.findFirst({ orderBy: { effectiveFrom: "desc" }, select: { effectiveFrom: true } });
  if (last && istDay(last.effectiveFrom) === istDay(new Date())) return null;
  return (
    <p className="mb-4 flex flex-wrap items-center gap-x-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
      <span>
        Today&apos;s rate (bhav) isn&apos;t set yet.{" "}
        {last ? `Rates from ${last.effectiveFrom.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" })} will be used.` : "No rates entered."}
      </span>
      <Link href="/erp/metal-rates" className="font-medium underline">Set today&apos;s bhav</Link>
    </p>
  );
}
