import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import {
  CUSTOMER_COOKIE,
  SESSION_HOURS,
  STAFF_COOKIE,
  signToken,
  verifyToken,
} from "./jwt";
import type { PermissionKey } from "./permissions";

const cookieOpts = (hours: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: hours * 3600,
});

// ───────────── Staff (ERP) ─────────────

export async function startStaffSession(userId: string) {
  const token = await signToken({ sub: userId, kind: "staff" });
  (await cookies()).set(STAFF_COOKIE, token, cookieOpts(SESSION_HOURS));
}

export async function endStaffSession() {
  (await cookies()).delete(STAFF_COOKIE);
}

export type StaffUser = {
  id: string;
  name: string;
  email: string;
  roleName: string;
  locationId: string | null;
  permissions: Set<string>;
};

/** Current staff user with permissions, or null. Cached per request. */
export const getStaff = cache(async (): Promise<StaffUser | null> => {
  const payload = await verifyToken((await cookies()).get(STAFF_COOKIE)?.value);
  if (!payload || payload.kind !== "staff") return null;
  const user = await db.user.findUnique({
    where: { id: payload.sub },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  });
  if (!user || !user.active) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roleName: user.role.name,
    locationId: user.locationId,
    permissions: new Set(user.role.permissions.map((rp) => rp.permission.key)),
  };
});

/** Use at the top of every ERP page / action. Redirects if not allowed. */
export async function requireStaff(permission?: PermissionKey): Promise<StaffUser> {
  const user = await getStaff();
  if (!user) redirect("/erp/login");
  if (permission && !user.permissions.has(permission)) redirect("/erp/forbidden");
  return user;
}

export function can(user: StaffUser | null, permission: PermissionKey) {
  return !!user?.permissions.has(permission);
}

// ───────────── Customers (storefront) ─────────────

export async function startCustomerSession(customerId: string) {
  const token = await signToken({ sub: customerId, kind: "customer" }, 24 * 30);
  (await cookies()).set(CUSTOMER_COOKIE, token, cookieOpts(24 * 30));
}

export async function endCustomerSession() {
  (await cookies()).delete(CUSTOMER_COOKIE);
}

export const getCustomer = cache(async () => {
  const payload = await verifyToken((await cookies()).get(CUSTOMER_COOKIE)?.value);
  if (!payload || payload.kind !== "customer") return null;
  return db.customer.findUnique({
    where: { id: payload.sub },
    select: { id: true, name: true, email: true, phone: true },
  });
});
