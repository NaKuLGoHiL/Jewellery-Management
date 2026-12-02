import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import { PageHeader, Section } from "@/components/ui";
import { ActionForm, Submit } from "@/components/action-form";
import { createUser, resetPassword, updateUser } from "../admin-actions";

export const metadata = { title: "Users" };

export default async function UsersPage() {
  await requireStaff("users.manage");
  const [users, roles, locations] = await Promise.all([
    db.user.findMany({ include: { role: true, location: true }, orderBy: { name: "asc" } }),
    db.role.findMany({ orderBy: { name: "asc" } }),
    db.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);

  const roleSelect = (value?: string) => (
    <select name="roleId" defaultValue={value} className="input" required>
      {roles.map((r) => (
        <option key={r.id} value={r.id}>{r.name}</option>
      ))}
    </select>
  );
  const locSelect = (value?: string | null) => (
    <select name="locationId" defaultValue={value ?? ""} className="input">
      <option value="">All locations</option>
      {locations.map((l) => (
        <option key={l.id} value={l.id}>{l.name}</option>
      ))}
    </select>
  );

  return (
    <>
      <PageHeader title="Users" subtitle="Staff accounts, their role and home location." />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>User</th>
                <th>Role · Location · Active</th>
                <th>Last login</th>
                <th>Password</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <p className="font-medium">{u.name}</p>
                    <p className="text-xs text-muted">{u.email}</p>
                  </td>
                  <td className="min-w-72">
                    <ActionForm action={updateUser} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <div className="w-36">{roleSelect(u.roleId)}</div>
                      <div className="w-36">{locSelect(u.locationId)}</div>
                      <label className="flex items-center gap-1 text-xs">
                        <input type="checkbox" name="active" defaultChecked={u.active} /> Active
                      </label>
                      <Submit className="btn-outline btn-sm">Save</Submit>
                    </ActionForm>
                  </td>
                  <td className="text-xs text-muted">{u.lastLoginAt ? dateTime(u.lastLoginAt) : "Never"}</td>
                  <td>
                    <ActionForm action={resetPassword} className="flex gap-1">
                      <input type="hidden" name="id" value={u.id} />
                      <input name="password" type="password" placeholder="New password" minLength={8} className="input w-32" required />
                      <Submit className="btn-outline btn-sm">Set</Submit>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Section title="Add user">
          <ActionForm action={createUser} className="space-y-3">
            <div>
              <label className="field-label">Name</label>
              <input name="name" className="input" required />
            </div>
            <div>
              <label className="field-label">Email</label>
              <input name="email" type="email" className="input" required />
            </div>
            <div>
              <label className="field-label">Temporary password</label>
              <input name="password" type="password" minLength={8} className="input" required />
            </div>
            <div>
              <label className="field-label">Role</label>
              {roleSelect()}
            </div>
            <div>
              <label className="field-label">Location</label>
              {locSelect()}
            </div>
            <Submit>Create user</Submit>
          </ActionForm>
        </Section>
      </div>
    </>
  );
}
