"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { AccountKind, AccountNature, CustomerSegment, Prisma } from "@prisma/client";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit, num, optStr, str } from "@/lib/util";
import type { ActionState } from "@/components/action-form";

const dt = (fd: FormData, k: string) => (str(fd, k) ? new Date(str(fd, k)) : null);

function accountData(fd: FormData): Omit<Prisma.AccountUncheckedCreateInput, "name" | "groupId"> {
  const ob = num(fd, "openingBalance");
  return {
    printName: optStr(fd, "printName"),
    shortName: optStr(fd, "shortName"),
    kind: (str(fd, "kind") || "GENERAL") as AccountKind,
    segment: (optStr(fd, "segment") as CustomerSegment | null) ?? null,
    openingBalance: str(fd, "obSide") === "Cr" ? -Math.abs(ob) : Math.abs(ob),
    openingFine: num(fd, "openingFine"),
    address: optStr(fd, "address"),
    city: optStr(fd, "city"),
    stateName: optStr(fd, "stateName"),
    stateCode: optStr(fd, "stateCode") ?? (optStr(fd, "gstin")?.slice(0, 2) || null),
    pincode: optStr(fd, "pincode"),
    country: optStr(fd, "country"),
    phone: optStr(fd, "phone"),
    mobile: optStr(fd, "mobile"),
    email: optStr(fd, "email"),
    website: optStr(fd, "website"),
    dob: dt(fd, "dob"),
    anniversary: dt(fd, "anniversary"),
    occupation: optStr(fd, "occupation"),
    reference: optStr(fd, "reference"),
    gstin: optStr(fd, "gstin")?.toUpperCase() ?? null,
    pan: optStr(fd, "pan")?.toUpperCase() ?? null,
    tan: optStr(fd, "tan"),
    uidNo: optStr(fd, "uidNo"),
    msmeNo: optStr(fd, "msmeNo"),
    hallmarkNo: optStr(fd, "hallmarkNo"),
    tdsPct: num(fd, "tdsPct"),
    tcsPct: num(fd, "tcsPct"),
    discountPct: num(fd, "discountPct"),
    creditDays: Math.round(num(fd, "creditDays")),
    creditLimit: num(fd, "creditLimit"),
    bankName: optStr(fd, "bankName"),
    bankAccountNo: optStr(fd, "bankAccountNo"),
    ifsc: optStr(fd, "ifsc"),
    active: fd.getAll("active").includes("on"),
  };
}

const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/;
const PAN = /^[A-Z]{5}\d{4}[A-Z]$/;

function check(fd: FormData) {
  if (!str(fd, "name")) return "Account name is required.";
  if (!str(fd, "groupId")) return "Choose a group.";
  const g = str(fd, "gstin").toUpperCase();
  if (g && !GSTIN.test(g)) return "GSTIN format looks wrong (15 characters, e.g. 27AAAAA0000A1Z5).";
  const p = str(fd, "pan").toUpperCase();
  if (p && !PAN.test(p)) return "PAN format looks wrong (e.g. AAAAA0000A).";
  return null;
}

export async function createAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("accounts.manage");
  const err = check(fd);
  if (err) return { error: err };
  if (await db.account.findUnique({ where: { name: str(fd, "name") } })) return { error: "An account with this name already exists." };
  const a = await db.account.create({ data: { name: str(fd, "name"), groupId: str(fd, "groupId"), ...accountData(fd) } });
  await audit(user.id, "account.create", "Account", a.id, { name: a.name });
  redirect(`/erp/accounts/${a.id}`);
}

export async function updateAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("accounts.manage");
  const err = check(fd);
  if (err) return { error: err };
  const id = str(fd, "id");
  const existing = await db.account.findUnique({ where: { id } });
  if (!existing) return { error: "Not found." };
  await db.account.update({
    where: { id },
    data: { ...(existing.code ? {} : { name: str(fd, "name") }), groupId: str(fd, "groupId"), ...accountData(fd) },
  });
  await audit(user.id, "account.update", "Account", id);
  revalidatePath(`/erp/accounts/${id}`);
  return { ok: "Account saved." };
}

export async function createGroup(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("accounts.manage");
  const name = str(fd, "name");
  if (!name) return { error: "Name is required." };
  if (await db.accountGroup.findUnique({ where: { name } })) return { error: "Group already exists." };
  const parentId = optStr(fd, "parentId");
  const parent = parentId ? await db.accountGroup.findUnique({ where: { id: parentId } }) : null;
  await db.accountGroup.create({ data: { name, parentId, nature: (parent?.nature ?? str(fd, "nature")) as AccountNature } });
  await audit(user.id, "accountGroup.create", "AccountGroup", null, { name });
  revalidatePath("/erp/account-groups");
  return { ok: `Group ${name} added.` };
}

/** Bank reconciliation: mark a bank entry as cleared on a date (or un-clear). */
export async function setCleared(fd: FormData) {
  await requireStaff("accounts.manage");
  const id = str(fd, "entryId");
  const on = str(fd, "clearedAt");
  await db.ledgerEntry.update({ where: { id }, data: { clearedAt: on ? new Date(on) : null } });
  revalidatePath("/erp/reports/bank-reconciliation");
}
