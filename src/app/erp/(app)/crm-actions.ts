"use server";

import { revalidateErp } from "@/lib/revalidate";
import type { Prisma } from "@prisma/client";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit, num, optStr, str } from "@/lib/util";
import type { ActionState } from "@/components/action-form";

export async function createLead(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireStaff("crm.manage");
  if (!str(fd, "name") || (!str(fd, "phone") && !str(fd, "email"))) return { error: "Name and phone or email are required." };
  await db.lead.create({ data: { name: str(fd, "name"), phone: optStr(fd, "phone"), email: optStr(fd, "email"), source: str(fd, "source") || "WALK_IN", interest: optStr(fd, "interest"), budget: num(fd, "budget") || null, assignedTo: optStr(fd, "assignedTo"), nextFollowUp: str(fd, "nextFollowUp") ? new Date(str(fd, "nextFollowUp")) : null, notes: optStr(fd, "notes") } });
  revalidateErp(["crm", "accounts"]);
  return { ok: "Lead added." };
}

/** Moves a lead along the pipeline; WON converts it into a customer account. */
export async function updateLead(fd: FormData) {
  const user = await requireStaff("crm.manage");
  const lead = await db.lead.findUnique({ where: { id: str(fd, "id") } });
  if (!lead) return;
  const status = str(fd, "status");
  let accountId = lead.accountId;
  if (status === "WON" && !accountId) {
    const existing = lead.phone ? await db.account.findFirst({ where: { mobile: lead.phone } }) : null;
    if (existing) accountId = existing.id;
    else {
      const grp = await db.accountGroup.findFirst({ where: { name: "Sundry Debtors" } });
      if (grp) accountId = (await db.account.create({ data: { name: lead.phone ? `${lead.name} (${lead.phone})` : lead.name, printName: lead.name, mobile: lead.phone, email: lead.email, groupId: grp.id, kind: "CUSTOMER", segment: Number(lead.budget ?? 0) >= 1000000 ? "HNI" : "RETAIL", reference: `Lead · ${lead.source}` } })).id;
    }
  }
  await db.lead.update({ where: { id: lead.id }, data: { status, accountId, nextFollowUp: str(fd, "nextFollowUp") ? new Date(str(fd, "nextFollowUp")) : lead.nextFollowUp, notes: str(fd, "note") ? `${lead.notes ? lead.notes + "\n" : ""}${new Date().toLocaleDateString("en-IN")}: ${str(fd, "note")}` : lead.notes } });
  await audit(user.id, `lead.${status.toLowerCase()}`, "Lead", lead.id);
  revalidateErp(["crm", "accounts"]);
}

export async function createReminder(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("crm.manage");
  if (!str(fd, "title") || !str(fd, "dueAt")) return { error: "Title and due date are required." };
  await db.reminder.create({ data: { title: str(fd, "title"), kind: str(fd, "kind") || "TASK", dueAt: new Date(str(fd, "dueAt")), accountId: optStr(fd, "accountId"), userId: user.id, notes: optStr(fd, "notes") } });
  revalidateErp(["crm", "accounts"]);
  return { ok: "Added." };
}

export async function toggleReminder(fd: FormData) {
  await requireStaff("crm.manage");
  const r = await db.reminder.findUnique({ where: { id: str(fd, "id") } });
  if (r) await db.reminder.update({ where: { id: r.id }, data: { done: !r.done } });
  revalidateErp(["crm", "accounts"]);
}

/** Customer filter for each campaign segment. */
async function audienceWhere(segment: string): Promise<Prisma.AccountWhereInput> {
  const base: Prisma.AccountWhereInput = { kind: "CUSTOMER", active: true, OR: [{ mobile: { not: null } }, { email: { not: null } }] };
  const m = new Date().getMonth() + 1;
  switch (segment) {
    case "HNI":
    case "CORPORATE":
    case "RETAIL":
      return { ...base, segment };
    case "BIRTHDAY_MONTH": {
      const ids = await db.$queryRaw<{ id: string }[]>`SELECT id FROM "Account" WHERE dob IS NOT NULL AND EXTRACT(MONTH FROM dob) = ${m}`;
      return { ...base, id: { in: ids.map((x) => x.id) } };
    }
    case "ANNIVERSARY_MONTH": {
      const ids = await db.$queryRaw<{ id: string }[]>`SELECT id FROM "Account" WHERE anniversary IS NOT NULL AND EXTRACT(MONTH FROM anniversary) = ${m}`;
      return { ...base, id: { in: ids.map((x) => x.id) } };
    }
    case "INACTIVE_180": {
      const since = new Date(Date.now() - 180 * 86400000);
      return { ...base, vouchers: { none: { type: "SALE", date: { gte: since } } } };
    }
    case "MARKETING_CONSENT":
      return { ...base, customerId: { in: (await db.customer.findMany({ where: { marketingConsent: true }, select: { id: true } })).map((c) => c.id) } };
    default:
      return base;
  }
}

export async function createCampaign(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireStaff("crm.manage");
  const segment = str(fd, "segment") || "ALL";
  if (!str(fd, "name") || !str(fd, "message")) return { error: "Name and message are required." };
  const audienceCount = await db.account.count({ where: await audienceWhere(segment) });
  const scheduledAt = str(fd, "scheduledAt") ? new Date(str(fd, "scheduledAt")) : null;
  await db.campaign.create({ data: { name: str(fd, "name"), channel: str(fd, "channel") || "WHATSAPP", segment, message: str(fd, "message"), scheduledAt, status: scheduledAt ? "SCHEDULED" : "DRAFT", audienceCount, createdBy: user.name } });
  revalidateErp(["crm", "accounts"]);
  return { ok: `Campaign saved · ${audienceCount} recipients.` };
}

/** Prototype: marks the campaign sent (no SMS/WhatsApp gateway is wired). */
export async function sendCampaign(fd: FormData) {
  const user = await requireStaff("crm.manage");
  const c = await db.campaign.findUnique({ where: { id: str(fd, "id") } });
  if (!c || c.status === "SENT") return;
  const audienceCount = await db.account.count({ where: await audienceWhere(c.segment) });
  await db.campaign.update({ where: { id: c.id }, data: { status: "SENT", sentAt: new Date(), audienceCount } });
  await audit(user.id, "campaign.send", "Campaign", c.id, { audienceCount });
  revalidateErp(["crm", "accounts"]);
}
