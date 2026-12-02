import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { AccountForm } from "@/components/account-form";
import { PageHeader } from "@/components/ui";
import { createAccount } from "../../account-actions";

export const metadata = { title: "New account" };

export default async function NewAccount({ searchParams }: PageProps<"/erp/accounts/new">) {
  await requireStaff("accounts.manage");
  const sp = await searchParams;
  const groups = await db.accountGroup.findMany({ orderBy: { name: "asc" } });
  const kind = typeof sp.kind === "string" ? sp.kind : "CUSTOMER";
  return (
    <div>
      <PageHeader title="New account" back={{ href: "/erp/accounts", label: "Accounts" }} />
      <AccountForm action={createAccount} groups={groups} defaultKind={kind} />
    </div>
  );
}
