"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { endStaffSession, getStaff, startStaffSession } from "@/lib/auth";
import { audit, str } from "@/lib/util";
import type { ActionState } from "@/components/action-form";

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export async function staffLogin(_: ActionState, fd: FormData): Promise<ActionState> {
  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  if (!email || !password) return { error: "Enter your email and password." };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0] ?? null;
  const userAgent = h.get("user-agent");

  // Simple brute-force protection based on recent login history
  const since = new Date(Date.now() - LOCK_MINUTES * 60_000);
  const recentFails = await db.loginHistory.count({
    where: { email, success: false, createdAt: { gte: since } },
  });
  if (recentFails >= MAX_FAILED) {
    return { error: `Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.` };
  }

  const user = await db.user.findUnique({ where: { email } });
  const ok = !!user && user.active && (await bcrypt.compare(password, user.passwordHash));
  await db.loginHistory.create({
    data: { email, userId: user?.id, success: ok, ip, userAgent },
  });
  if (!ok || !user) return { error: "Invalid email or password." };

  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await startStaffSession(user.id);
  redirect("/erp");
}

export async function staffLogout() {
  const user = await getStaff();
  if (user) await audit(user.id, "auth.logout", "User", user.id);
  await endStaffSession();
  redirect("/erp/login");
}
