import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHeader, Section } from "@/components/ui";
import { createGroup } from "../account-actions";

export const metadata = { title: "Account groups" };

export default async function Groups() {
  await requireStaff("accounts.manage");
  const groups = await db.accountGroup.findMany({ include: { _count: { select: { accounts: true } }, parent: true }, orderBy: [{ nature: "asc" }, { name: "asc" }] });
  return (
    <div className="space-y-6">
      <PageHeader title="Account groups" subtitle="Chart of accounts. Group nature drives the trial balance, P&L and balance sheet." back={{ href: "/erp/accounts", label: "Accounts" }} />
      <Section title="Add group">
        <ActionForm action={createGroup} className="grid gap-3 sm:grid-cols-4">
          <input name="name" placeholder="Group name" className="input" required />
          <select name="parentId" className="input"><option value="">No parent</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
          <select name="nature" className="input"><option>ASSET</option><option>LIABILITY</option><option>INCOME</option><option>EXPENSE</option></select>
          <Submit>Add</Submit>
        </ActionForm>
      </Section>
      <div className="card overflow-x-auto">
        <table className="tbl"><thead><tr><th>Group</th><th>Under</th><th>Nature</th><th className="text-right">Accounts</th></tr></thead>
          <tbody>{groups.map((g) => <tr key={g.id}><td className="font-medium">{g.name}</td><td>{g.parent?.name ?? "Primary"}</td><td>{g.nature.toLowerCase()}</td><td className="text-right">{g._count.accounts}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
