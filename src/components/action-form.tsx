"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

export type ActionState = { error?: string; ok?: string } | undefined;
type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;
type Stamped = (ActionState & { at?: number }) | undefined;

export function Submit({
  children,
  className = "btn-primary",
  confirm,
}: {
  children: React.ReactNode;
  className?: string;
  confirm?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={className}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending ? "Working…" : children}
    </button>
  );
}

/**
 * A form bound to a server action that displays its error / success message.
 * React resets uncontrolled fields after each submission.
 */
export function ActionForm({
  action,
  children,
  className,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
}) {
  // Stamp each result so a repeated message still re-shows its toast.
  const [state, formAction] = useActionState(async (prev: Stamped, fd: FormData): Promise<Stamped> => {
    const r = await action(prev, fd);
    return r ? { ...r, at: Date.now() } : r;
  }, undefined);
  return (
    <form action={formAction} className={className} data-entry="">
      {children}
      {state?.error && (
        <p role="alert" className="form-msg mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="form-msg mt-2 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {state.ok}
        </p>
      )}
      {/* ERP only: the same message as a toast (the inline one stays for screen readers) */}
      {(state?.error || state?.ok) && (
        <div key={state.at} aria-hidden data-ok={state.error ? "false" : "true"} className="erp-toast-box">
          <span className={`grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-bold ${state.error ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
            {state.error ? "!" : "✓"}
          </span>
          <span>{state.error ?? state.ok}</span>
        </div>
      )}
    </form>
  );
}
