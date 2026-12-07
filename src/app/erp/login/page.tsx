import { redirect } from "next/navigation";
import { getStaff } from "@/lib/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { staffLogin } from "../auth-actions";

export const metadata = { title: "Staff sign in" };

export default async function LoginPage() {
  if (await getStaff()) redirect("/erp");
  return (
    <main className="erp grid min-h-screen lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      {/* Onyx brand panel (desktop only) */}
      <section
        aria-hidden
        className="relative hidden flex-col justify-between overflow-hidden bg-[image:var(--erp-hero)] p-12 text-[#f8f4ec] lg:flex"
      >
        <span className="relative flex h-8 w-12">
          <span className="absolute left-0 size-8 rounded-full bg-[var(--erp-champagne)]" />
          <span className="absolute left-4 size-8 rounded-full bg-[var(--erp-accent)] ring-2 ring-[var(--erp-onyx)]" />
        </span>
        <div>
          <p className="erp-display text-[88px] leading-none text-[var(--erp-champagne)] italic">Aurum</p>
          <span className="mt-6 block h-px w-24 bg-[var(--erp-champagne)]/60" />
          <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-[#f8f4ec]/75">
            Stock, billing, karigar work and accounts for the atelier, in one ledger.
          </p>
        </div>
        <p className="text-[12px] tracking-[0.2em] text-[var(--erp-champagne)]/70 uppercase">Fine jewellery · Back office</p>
      </section>

      <div className="grid place-items-center px-4 py-10">
        <div className="w-full max-w-[420px]">
          <div className="mb-6 flex items-center justify-center gap-3 lg:hidden">
            <span aria-hidden className="relative flex h-8 w-12">
              <span className="absolute left-0 size-8 rounded-full bg-[var(--erp-champagne)]" />
              <span className="absolute left-4 size-8 rounded-full bg-[var(--erp-accent)] ring-2 ring-[var(--erp-canvas)]" />
            </span>
            <span className="text-[22px] font-semibold text-ink">
              <span className="erp-display text-[28px] italic">Aurum</span> ERP
            </span>
          </div>
          <div className="rounded-[28px] border border-[var(--erp-line)] bg-[var(--erp-surface)] p-8 shadow-[0_30px_60px_-30px_rgb(60_45_20/0.25)]">
            <h1 className="erp-display text-[32px] leading-tight text-ink">Welcome back</h1>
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
      </div>
    </main>
  );
}
