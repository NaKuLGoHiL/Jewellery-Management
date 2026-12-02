import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { label } from "@/lib/format";
import { PageHeader, Section } from "@/components/ui";
import { ActionForm, Submit } from "@/components/action-form";
import { createRole, saveRolePermissions } from "../admin-actions";

export const metadata = { title: "Roles & Permissions" };

export default async function RolesPage() {
  await requireStaff("roles.manage");
  const [roles, permissions] = await Promise.all([
    db.role.findMany({
      include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } },
      orderBy: { name: "asc" },
    }),
    db.permission.findMany({ orderBy: [{ module: "asc" }, { action: "asc" }] }),
  ]);
  const modules = [...new Set(permissions.map((p) => p.module))];

  return (
    <>
      <PageHeader
        title="Roles & Permissions"
        subtitle="Module-level and action-level access for each role. Changes apply on the user's next page load."
      />
      <div className="space-y-6">
        {roles.map((role) => {
          const has = new Set(role.permissions.map((rp) => rp.permission.key));
          return (
            <Section
              key={role.id}
              title={`${role.name} · ${role._count.users} user${role._count.users === 1 ? "" : "s"}`}
            >
              {role.description && <p className="mb-3 text-sm text-muted">{role.description}</p>}
              <ActionForm action={saveRolePermissions}>
                <input type="hidden" name="roleId" value={role.id} />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {modules.map((m) => (
                    <fieldset key={m} className="rounded-md border border-line p-3">
                      <legend className="px-1 text-xs font-semibold tracking-wide uppercase">{label(m)}</legend>
                      {permissions
                        .filter((p) => p.module === m)
                        .map((p) => (
                          <label key={p.key} className="flex items-center gap-2 py-0.5 text-sm">
                            <input type="checkbox" name="perm" value={p.key} defaultChecked={has.has(p.key)} />
                            {p.label}
                          </label>
                        ))}
                    </fieldset>
                  ))}
                </div>
                <div className="mt-3">
                  <Submit className="btn-outline">Save permissions</Submit>
                </div>
              </ActionForm>
            </Section>
          );
        })}

        <Section title="New role">
          <ActionForm action={createRole} className="flex flex-wrap items-end gap-3">
            <div>
              <label className="field-label">Name</label>
              <input name="name" className="input" required />
            </div>
            <div className="min-w-64 flex-1">
              <label className="field-label">Description</label>
              <input name="description" className="input" />
            </div>
            <Submit>Create role</Submit>
          </ActionForm>
        </Section>
      </div>
    </>
  );
}
