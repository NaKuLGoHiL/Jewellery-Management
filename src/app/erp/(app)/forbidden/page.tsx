import Link from "next/link";

export default function Forbidden() {
  return (
    <div className="card mx-auto max-w-md p-8 text-center">
      <h1 className="font-serif text-2xl font-semibold">Access restricted</h1>
      <p className="mt-2 text-sm text-muted">
        Your role does not have permission for this page or action. Ask an administrator to update your role.
      </p>
      <Link href="/erp" className="btn-outline mt-4">Back to dashboard</Link>
    </div>
  );
}
