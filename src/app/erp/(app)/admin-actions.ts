"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { audit, optStr, str } from "@/lib/util";
import type { ActionState } from "@/components/action-form";

export async function createUser(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("users.manage");
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  const roleId = str(fd, "roleId");
  const locationId = optStr(fd, "locationId");
  if (!name || !email || !roleId) return { error: "Name, email and role are required." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (await db.user.findUnique({ where: { email } })) return { error: "A user with this email already exists." };

  const user = await db.user.create({
    data: { name, email, roleId, locationId, passwordHash: await bcrypt.hash(password, 10) },
  });
  await audit(me.id, "user.create", "User", user.id, { email, roleId });
  revalidatePath("/erp/users");
  return { ok: `User ${name} created.` };
}

export async function updateUser(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("users.manage");
  const id = str(fd, "id");
  const roleId = str(fd, "roleId");
  const locationId = optStr(fd, "locationId");
  const active = fd.get("active") === "on";
  if (id === me.id && !active) return { error: "You cannot deactivate your own account." };
  await db.user.update({ where: { id }, data: { roleId, locationId, active } });
  await audit(me.id, "user.update", "User", id, { roleId, locationId, active });
  revalidatePath("/erp/users");
  return { ok: "Saved." };
}

export async function resetPassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("users.manage");
  const id = str(fd, "id");
  const password = str(fd, "password");
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  await db.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(password, 10) } });
  await audit(me.id, "user.reset_password", "User", id);
  return { ok: "Password updated." };
}

export async function createRole(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("roles.manage");
  const name = str(fd, "name");
  if (!name) return { error: "Role name is required." };
  if (await db.role.findUnique({ where: { name } })) return { error: "Role already exists." };
  const role = await db.role.create({ data: { name, description: optStr(fd, "description") } });
  await audit(me.id, "role.create", "Role", role.id, { name });
  revalidatePath("/erp/roles");
  return { ok: `Role ${name} created.` };
}

export async function saveRolePermissions(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireStaff("roles.manage");
  const roleId = str(fd, "roleId");
  const role = await db.role.findUnique({ where: { id: roleId } });
  if (!role) return { error: "Role not found." };
  const keys = fd.getAll("perm").map(String);

  // Guard: never let the current user's role lose role management
  if (role.id === (await db.user.findUnique({ where: { id: me.id } }))?.roleId && !keys.includes("roles.manage")) {
    return { error: "You cannot remove role management from your own role." };
  }

  const perms = await db.permission.findMany({ where: { key: { in: keys } } });
  await db.$transaction([
    db.rolePermission.deleteMany({ where: { roleId } }),
    db.rolePermission.createMany({ data: perms.map((p) => ({ roleId, permissionId: p.id })) }),
  ]);
  await audit(me.id, "role.permissions", "Role", roleId, { permissions: keys });
  revalidatePath("/erp/roles");
  return { ok: `Permissions for ${role.name} saved.` };
}
