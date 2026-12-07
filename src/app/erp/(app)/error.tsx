"use client";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErpError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="card max-w-md p-8 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-red-50 text-red-600">
          <AlertTriangle size={22} aria-hidden />
        </span>
        <h1 className="mt-4 text-[20px] font-bold text-ink">Something went wrong</h1>
        <p className="mt-1.5 text-[14px] text-muted">
          This screen couldn&apos;t load. Your data is safe — try again, or go back to the dashboard.
        </p>
        {error.digest && <p className="mt-2 font-mono text-[12px] text-stone-400">Ref {error.digest}</p>}
        <div className="mt-6 flex justify-center gap-2">
          <button type="button" onClick={reset} className="btn-primary">
            <RotateCcw size={16} aria-hidden /> Try again
          </button>
          <Link href="/erp" className="btn-outline">
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
