"use server";

import { revalidateErp } from "@/lib/revalidate";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { ErpError, approverFor } from "@/lib/erp";
import { lineForTag } from "@/lib/tag-line";
import { StockError } from "@/lib/inventory";
import { audit, str } from "@/lib/util";
import { cancelVoucher, postVoucher } from "@/lib/voucher-engine";
import type { ItemLine, VoucherInput } from "@/lib/voucher-calc";
import type { ActionState } from "@/components/action-form";

export async function saveVoucher(input: VoucherInput): Promise<{ error?: string; id?: string; number?: string }> {
  const user = await requireStaff("vouchers.create");
  // Approval matrix: a sale discount above the DISCOUNT threshold needs the approver role (Store Manager / Admin).
  if (input.type === "SALE") {
    const discount = Number(input.discount ?? 0) + input.items.reduce((s, l) => s + Number(l.discount ?? 0), 0);
    const role = discount > 0 ? await approverFor("DISCOUNT", discount) : null;
    if (role && role !== user.roleName && user.roleName !== "Administrator") {
      return { error: `A discount of ₹${discount.toLocaleString("en-IN")} needs ${role} approval: ask them to post this bill or reduce the discount.` };
    }
  }
  try {
    const v = await postVoucher(input, user.id);
    await audit(user.id, `voucher.${input.type.toLowerCase()}`, "Voucher", v.id, { number: v.number });
    if (input.salesOrderId && input.type === "SALE") {
      await db.salesOrder.update({ where: { id: input.salesOrderId }, data: { status: "DELIVERED" } });
      revalidateErp(["vouchers", "stock", "accounts"]);
    }
    revalidateErp(["vouchers", "stock", "accounts"]);
    return { id: v.id, number: v.number };
  } catch (e) {
    if (e instanceof ErpError || e instanceof StockError) return { error: e.message };
    console.error(e);
    return { error: e instanceof Error ? e.message : "Could not save the voucher." };
  }
}

/** Prefills a voucher line from a tag number (barcode scan). */
export async function lookupTag(tag: string): Promise<{ error?: string; line?: ItemLine; status?: string; location?: string }> {
  await requireStaff("vouchers.create");
  const r = await lineForTag(tag);
  if (!r) return { error: `Tag ${tag} not found.` };
  return { line: r.line, status: r.item.status, location: r.item.location.name };
}

export async function cancelVoucherAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("vouchers.cancel");
  const id = str(fd, "id");
  const reason = str(fd, "reason");
  if (!reason) return { error: "Give a reason for cancelling." };
  try {
    await cancelVoucher(id, user.id, reason);
    await audit(user.id, "voucher.cancel", "Voucher", id, { reason });
  } catch (e) {
    if (e instanceof ErpError || e instanceof StockError) return { error: e.message };
    throw e;
  }
  revalidateErp(["vouchers", "stock", "accounts"]);
  redirect(`/erp/vouchers/${id}`);
}
