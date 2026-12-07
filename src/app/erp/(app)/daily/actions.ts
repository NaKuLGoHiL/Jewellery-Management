"use server";

import { revalidateErp } from "@/lib/revalidate";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit, num, str } from "@/lib/util";
import { dailySummary } from "./summary";
import type { ActionState } from "@/components/action-form";

export async function closeDay(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("store.dayclose");
  const locationId = str(fd, "locationId");
  const day = str(fd, "date");
  if (!locationId || !day) return { error: "Choose site and date." };
  const s = await dailySummary(locationId, new Date(day));
  const counted = num(fd, "countedCash");
  const d = new Date(`${day}T00:00:00Z`);
  if (await db.dayClose.findUnique({ where: { locationId_date: { locationId, date: d } } })) return { error: "This day is already closed." };
  await db.dayClose.create({
    data: { locationId, date: d, openingCash: s.openingCash, cashIn: s.cashIn, cashOut: s.cashOut, closingCash: s.closingCash, countedCash: counted, salesTotal: s.byType.SALE ?? 0, closedBy: user.name },
  });
  await audit(user.id, "day.close", "DayClose", null, { locationId, day, counted, closing: s.closingCash });
  revalidateErp(["vouchers", "accounts"]);
  const diff = counted - s.closingCash;
  return { ok: `Day closed.${Math.abs(diff) > 0.5 ? ` Cash difference ₹${diff.toFixed(2)} recorded.` : " Cash tallies."}` };
}
