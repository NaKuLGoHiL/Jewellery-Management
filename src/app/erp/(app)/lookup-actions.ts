"use server";

import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/util";
import { revalidateErp } from "@/lib/revalidate";
import { PREFILL_KINDS, SEARCH_KINDS, prefill, search, type Option, type Prefill, type PrefillKind, type SearchKind } from "@/lib/lookups";

/** Type-ahead search for the ERP pickers (≤ 10 results). */
export async function searchAction(kind: SearchKind, q: string): Promise<Option[]> {
  await requireStaff();
  if (!SEARCH_KINDS.includes(kind)) return [];
  return search(kind, String(q ?? "").slice(0, 60));
}

/** Ready-to-use form values for something the user picked or typed (product, tag, voucher no…). */
export async function prefillAction(kind: PrefillKind, key: string, ctx: Record<string, string> = {}): Promise<Prefill | null> {
  await requireStaff();
  if (!PREFILL_KINDS.includes(kind)) return null;
  return prefill(kind, String(key ?? "").slice(0, 80), ctx);
}

const QUICK_GROUP: Record<"CUSTOMER" | "SUPPLIER" | "KARIGAR", string> = {
  CUSTOMER: "Sundry Debtors",
  SUPPLIER: "Sundry Creditors",
  KARIGAR: "Karigars",
};

/**
 * Inline "+ New account" from a picker: creates (or finds by mobile) a party without leaving the form.
 * Customers can be added by counter staff; suppliers and karigars need accounts.manage.
 */
export async function quickCreateAccount(input: { kind: "CUSTOMER" | "SUPPLIER" | "KARIGAR"; name: string; mobile: string }): Promise<{ error?: string; option?: Option }> {
  const user = await requireStaff();
  const kind = input.kind in QUICK_GROUP ? input.kind : "CUSTOMER";
  const allowed =
    user.permissions.has("accounts.manage") ||
    (kind === "CUSTOMER" && ["vouchers.create", "salesorders.manage", "repairs.manage", "exchange.manage"].some((p) => user.permissions.has(p as never)));
  if (!allowed) return { error: "You don't have permission to add this kind of account." };
  const name = String(input.name ?? "").trim().replace(/\s+/g, " ");
  const mobile = String(input.mobile ?? "").replace(/\D/g, "").slice(-10);
  if (!name) return { error: "Enter a name." };
  if (mobile && mobile.length !== 10) return { error: "Mobile should be 10 digits." };
  if (mobile) {
    const existing = await db.account.findFirst({ where: { OR: [{ mobile }, { phone: mobile }] }, select: { id: true, name: true, mobile: true } });
    if (existing) return { option: { id: existing.id, label: existing.name, sub: `${existing.mobile ?? mobile} · already existed` } };
  }
  const grp = await db.accountGroup.findFirst({ where: { name: QUICK_GROUP[kind] } });
  if (!grp) return { error: `${QUICK_GROUP[kind]} group missing. Run the seed.` };
  const taken = await db.account.findUnique({ where: { name }, select: { id: true } });
  const a = await db.account.create({
    data: {
      name: taken ? `${name} (${mobile || Date.now().toString().slice(-4)})` : name,
      printName: name,
      mobile: mobile || null,
      groupId: grp.id,
      kind,
      ...(kind === "CUSTOMER" && { segment: "RETAIL" as const }),
    },
  });
  await audit(user.id, "account.create", "Account", a.id, { name: a.name, via: "quick-create" });
  revalidateErp(["accounts"]);
  return { option: { id: a.id, label: a.name, sub: mobile } };
}
