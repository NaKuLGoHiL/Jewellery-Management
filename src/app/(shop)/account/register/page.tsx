import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { registerCustomer } from "../../actions";

export const metadata = { title: "Create account" };

export default async function Register(props: PageProps<"/account/register">) {
  const sp = await props.searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/account";
  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-center font-serif text-4xl font-semibold">Create account</h1>
      <ActionForm action={registerCustomer} className="card mt-6 space-y-4 p-6">
        <input type="hidden" name="next" value={next} />
        <div><label className="field-label">Full name</label><input name="name" className="input" required autoComplete="name" /></div>
        <div><label className="field-label">Email</label><input name="email" type="email" className="input" required autoComplete="email" /></div>
        <div><label className="field-label">Phone</label><input name="phone" type="tel" className="input" autoComplete="tel" /></div>
        <div><label className="field-label">Password (min 8 characters)</label><input name="password" type="password" minLength={8} className="input" required autoComplete="new-password" /></div>
        <label className="flex items-start gap-2 text-xs text-muted">
          <input type="checkbox" name="marketingConsent" className="mt-0.5" />
          Send me new collection launches and offers by email / SMS / WhatsApp.
        </label>
        <Submit className="btn-primary w-full rounded-full">Create account</Submit>
      </ActionForm>
      <p className="mt-4 text-center text-sm">
        Already registered? <Link href={`/account/login?next=${encodeURIComponent(next)}`} className="text-gold-700 underline">Sign in</Link>
      </p>
    </div>
  );
}
