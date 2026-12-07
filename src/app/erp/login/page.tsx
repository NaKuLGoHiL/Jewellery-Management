import { redirect } from "next/navigation";
import { getStaff } from "@/lib/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { staffLogin } from "../auth-actions";

export const metadata = { title: "Staff sign in" };

export default async function LoginPage() {
  if (await getStaff()) redirect("/erp");
  return (
    <main className="erp grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-6 flex items-center justify-center gap-3">
          <span aria-hidden className="relative flex h-8 w-12">
            <span className="absolute left-0 size-8 rounded-full bg-[var(--erp-primary)]" />
            <span className="absolute left-4 size-8 rounded-full bg-[var(--erp-accent)] mix-blend-multiply" />
          </span>
          <span className="text-[22px] font-semibold text-stone-700">Aurum ERP</span>
        </div>
        <div className="rounded-[28px] border border-[var(--erp-line)] bg-white p-8 shadow-[0_30px_60px_-30px_rgb(20_20_40/0.3)]">
          <h1 className="text-[24px] font-bold text-ink">Welcome back</h1>
          <p className="mt-1 text-[14px] text-muted">Sign in to the business management system.</p>
          <ActionForm action={staffLogin} className="mt-7 space-y-4">
            <div>
              <label htmlFor="email" className="field-label">Email</label>
              <input id="email" name="email" type="email" required autoComplete="username" className="input" />
            </div>
            <div>
              <label htmlFor="password" className="field-label">Password</label>
              <input id="password" name="password" type="password" required autoComplete="current-password" className="input" />
            </div>
            <Submit className="btn-primary !h-11 w-full">Sign in</Submit>
          </ActionForm>
        </div>
        <p className="mt-5 text-center text-[13px] text-muted">Demo accounts are listed in the project README.</p>
      </div>
    </main>
  );
}
