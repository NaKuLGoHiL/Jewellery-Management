import { redirect } from "next/navigation";
import { getStaff } from "@/lib/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { staffLogin } from "../auth-actions";
import { SplitWords } from "@/components/split-text";
import { Tilt } from "@/components/motion";

export const metadata = { title: "Staff sign in" };

export default async function LoginPage() {
  if (await getStaff()) redirect("/erp");
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <section className="relative hidden overflow-hidden bg-stone-900 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(220,188,114,0.25),transparent_55%)]" />
        <div aria-hidden className="spin-slow absolute top-1/2 left-1/2 aspect-square w-[95%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold-300/20 border-t-gold-300/70" />
        <div aria-hidden className="spin-slow-rev absolute top-1/2 left-1/2 aspect-square w-[82%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-gold-300/20" />
        <div className="animate-scale-in absolute top-1/2 left-1/2 w-[70%] -translate-x-1/2 -translate-y-1/2">
          <Tilt className="rounded-[2.5rem]" max={14}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="https://images.unsplash.com/photo-1705326454924-f6777522b030?auto=format&fit=crop&q=80&w=900&h=900" alt="" className="animate-float w-full rounded-[2.5rem] opacity-95 shadow-2xl shadow-black/50" />
          </Tilt>
        </div>
        <div className="absolute inset-x-0 bottom-0 p-10 text-white">
          <p className="text-shimmer font-serif text-4xl">Aurum</p>
          <p className="mt-2 max-w-sm text-sm text-stone-400">
            Design, production, inventory, stores and online orders in one connected system.
          </p>
        </div>
      </section>

      {/* Form */}
      <section className="grid place-items-center bg-cream px-4">
        <div className="animate-fade-up w-full max-w-sm">
          <div className="mb-8">
            <p className="font-serif text-4xl font-semibold lg:hidden">Aurum</p>
            <h1 className="mt-1 font-serif text-3xl font-semibold"><SplitWords text="Welcome back" delay={150} step={110} /></h1>
            <p className="text-sm text-muted">Sign in to the business management system.</p>
          </div>
          <ActionForm action={staffLogin} className="card ring-glow stagger space-y-4 p-6 shadow-xl shadow-gold-700/10">
            <div>
              <label htmlFor="email" className="field-label">Email</label>
              <input id="email" name="email" type="email" required autoComplete="username" className="input" />
            </div>
            <div>
              <label htmlFor="password" className="field-label">Password</label>
              <input id="password" name="password" type="password" required autoComplete="current-password" className="input" />
            </div>
            <Submit className="btn-primary sheen w-full py-2.5">Sign in</Submit>
          </ActionForm>
          <p className="mt-4 text-center text-xs text-muted">Demo accounts are listed in the project README.</p>
        </div>
      </section>
    </main>
  );
}
