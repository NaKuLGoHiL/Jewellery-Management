import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { loginCustomer } from "../../actions";

export const metadata = { title: "Sign in" };

export default async function CustomerLogin(props: PageProps<"/account/login">) {
  const sp = await props.searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/account";
  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-center font-serif text-4xl font-semibold">Welcome back</h1>
      <ActionForm action={loginCustomer} className="card mt-6 space-y-4 p-6">
        <input type="hidden" name="next" value={next} />
        <div><label className="field-label">Email</label><input name="email" type="email" className="input" required autoComplete="email" /></div>
        <div><label className="field-label">Password</label><input name="password" type="password" className="input" required autoComplete="current-password" /></div>
        <Submit className="btn-primary w-full rounded-full">Sign in</Submit>
      </ActionForm>
      <p className="mt-4 text-center text-sm">
        New here? <Link href={`/account/register?next=${encodeURIComponent(next)}`} className="text-gold-700 underline">Create an account</Link>
      </p>
    </div>
  );
}
