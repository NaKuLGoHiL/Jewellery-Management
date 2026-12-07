import { redirect } from "next/navigation";
import { getStaff } from "@/lib/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { staffLogin } from "../auth-actions";

export const metadata = { title: "Staff sign in" };

export default async function LoginPage() {
  if (await getStaff()) redirect("/erp");
  return (
    <main className="erp grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-[380px]">
        <div className="mb-5 flex items-center justify-center gap-2 text-[17px] font-semibold text-ink">
          <span aria-hidden className="grid size-8 place-items-center rounded-md bg-[var(--erp-ink)] text-[14px] font-bold text-white">A</span>
          Aurum ERP
        </div>
        <div className="card p-6">
          <h1 className="text-[18px] font-semibold text-ink">Sign in</h1>
          <p className="mt-0.5 text-[13px] text-muted">Business management system</p>
          <ActionForm action={staffLogin} className="mt-5 space-y-3">
            <div>
              <label htmlFor="email" className="field-label">Email</label>
              <input id="email" name="email" type="email" required autoFocus autoComplete="username" className="input" />
            </div>
            <div>
              <label htmlFor="password" className="field-label">Password</label>
              <input id="password" name="password" type="password" required autoComplete="current-password" className="input" />
            </div>
            <Submit className="btn-primary w-full">Sign in</Submit>
          </ActionForm>
        </div>
        <p className="mt-4 text-center text-[12.5px] text-muted">Demo accounts are listed in the project README.</p>
      </div>
    </main>
  );
}
