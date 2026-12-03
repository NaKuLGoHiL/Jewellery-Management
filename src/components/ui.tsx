import Link from "next/link";
import { Check, ChevronRight, Inbox, type LucideIcon } from "lucide-react";
import { label } from "@/lib/format";

/* ───────────────────────── Page header ───────────────────────── */

export function PageHeader({
  title,
  subtitle,
  actions,
  back,
  tabs,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
  tabs?: React.ReactNode;
}) {
  return (
    <div className="mb-8 border-b border-line pb-6">
      {back && (
        <nav aria-label="Breadcrumb" className="eyebrow mb-3 flex items-center gap-1.5 text-muted">
          <Link href={back.href} className="hover:text-stone-900">
            {back.label}
          </Link>
          <ChevronRight size={12} aria-hidden />
          <span className="truncate text-stone-700">{title}</span>
        </nav>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-serif text-3xl font-medium tracking-[0.02em] text-ink md:text-4xl">{title}</h1>
          {subtitle && <p className="mt-2 max-w-3xl text-[13px] leading-relaxed text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {tabs && <div className="mt-4 border-b border-stone-200">{tabs}</div>}
    </div>
  );
}

/* ───────────────────────── Badge ───────────────────────── */

type Tone = "success" | "warning" | "danger" | "info" | "accent" | "neutral";

const TONE_CLASS: Record<Tone, string> = {
  success: "bg-sage/10 text-sage ring-sage/25",
  warning: "bg-gold-50 text-gold-700 ring-gold-500/30",
  danger: "bg-terracotta/10 text-terracotta ring-terracotta/25",
  info: "bg-[#eef0f0] text-[#4f6470] ring-[#4f6470]/20",
  accent: "bg-[#f1ece8] text-[#7a5c6a] ring-[#7a5c6a]/20",
  neutral: "bg-cream text-muted ring-ink/10",
};
const DOT_CLASS: Record<Tone, string> = {
  success: "bg-sage",
  warning: "bg-gold-500",
  danger: "bg-terracotta",
  info: "bg-[#4f6470]",
  accent: "bg-[#7a5c6a]",
  neutral: "bg-stone-400",
};

const STATUS_TONE: Record<string, Tone> = {
  // success
  APPROVED: "success", ACTIVE: "success", IN_STOCK: "success", DELIVERED: "success", PAID: "success",
  POSTED: "success", ACCEPTED: "success", COMPLETED: "success", PASS: "success", ADJUSTED: "success",
  FOUND: "success", WON: "success", READY: "success",
  // warning
  REVISION_REQUESTED: "warning", RESERVED: "warning", PENDING_PAYMENT: "warning", PENDING: "warning",
  PARTIAL: "warning", PENDING_QC: "warning", QC: "warning", REQUESTED: "warning", OPEN: "warning",
  WRONG_LOCATION: "warning",
  // danger
  REJECTED: "danger", DISCONTINUED: "danger", DAMAGED: "danger", LOST: "danger", CANCELLED: "danger",
  FAILED: "danger", FAIL: "danger", NOT_IN_STOCK: "danger", UNKNOWN: "danger",
  // info
  SUBMITTED: "info", IN_TRANSIT: "info", CONFIRMED: "info", RECEIVED: "info", MATERIAL_ISSUED: "info",
  HALLMARKING: "info", VALUED: "info", SCHEDULED: "info", NEW: "info", CAD: "info", ORDERED: "info",
  SENT: "info", PACKED: "info", IN_PROCESS: "info", IN_PRODUCTION: "info", SENT_TO_KARIGAR: "info",
  CONTACTED: "info", RPT: "info", TAGGING: "info", SAMPLE: "info",
  // accent
  SHIPPED: "accent", ON_APPROVAL: "accent", CONSIGNMENT: "accent", CERTIFICATION: "accent",
  QUALIFIED: "accent", FINAL_CAD: "accent",
};

export function toneFor(value: string): Tone {
  return STATUS_TONE[value] ?? "neutral";
}

export function Badge({ value, tone, children }: { value: string; tone?: Tone; children?: React.ReactNode }) {
  const t = tone ?? toneFor(value);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.1em] whitespace-nowrap uppercase ring-1 ring-inset ${TONE_CLASS[t]}`}
    >
      <span className={`size-1.5 rounded-full ${DOT_CLASS[t]}`} aria-hidden />
      {children ?? label(value)}
    </span>
  );
}

/* ───────────────────────── Stat cards ───────────────────────── */

export function Stat({
  label,
  value,
  hint,
  icon: Icon,
  delta,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: LucideIcon;
  delta?: { value: string; positive?: boolean };
}) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="eyebrow text-[10px] text-muted">{label}</p>
        {Icon && (
          <span className="grid size-7 place-items-center rounded-full border border-line text-muted">
            <Icon size={15} aria-hidden />
          </span>
        )}
      </div>
      <p className="mt-3 font-serif text-[2rem] leading-none font-medium text-ink tabular-nums">{value}</p>
      {(hint || delta) && (
        <p className="mt-2 flex items-center gap-2 text-xs text-muted">
          {delta && (
            <span className={delta.positive === false ? "font-medium text-terracotta" : "font-medium text-sage"}>
              {delta.value}
            </span>
          )}
          {hint}
        </p>
      )}
    </div>
  );
}
export { Stat as StatCard };

/* ───────────────────────── Empty states ───────────────────────── */

export function EmptyState({
  icon: Icon = Inbox,
  title,
  children,
  action,
}: {
  icon?: LucideIcon;
  title?: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <span className="mb-3 grid size-10 place-items-center rounded-full bg-stone-100 text-stone-400">
        <Icon size={18} aria-hidden />
      </span>
      {title && <p className="text-sm font-medium text-stone-900">{title}</p>}
      {children && <p className="mt-1 max-w-sm text-sm text-stone-500">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="card">
      <EmptyState>{children}</EmptyState>
    </div>
  );
}

/* ───────────────────────── Sections & forms ───────────────────────── */

export function Section({
  title,
  description,
  children,
  actions,
  flush,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  actions?: React.ReactNode;
  /** Remove body padding (for tables that run edge to edge). */
  flush?: boolean;
}) {
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="text-[11px] font-semibold tracking-[0.16em] text-ink uppercase">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-stone-500">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

/** Settings-style form group: title + description on the left, fields on the right. */
export function FormSection({
  title,
  description,
  children,
  columns = 2,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  columns?: 1 | 2 | 3 | 4;
}) {
  const cols = { 1: "", 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[columns];
  return (
    <div className="grid gap-4 border-b border-stone-200 py-6 first:pt-0 last:border-0 md:grid-cols-[minmax(0,14rem)_1fr] md:gap-8">
      <div>
        <h3 className="text-sm font-semibold text-stone-900">{title}</h3>
        {description && <p className="mt-1 text-xs leading-relaxed text-stone-500">{description}</p>}
      </div>
      <div className={`grid grid-cols-1 gap-4 ${cols}`}>{children}</div>
    </div>
  );
}

/** Labelled field wrapper (label above input). */
export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-stone-500">{hint}</span>}
    </label>
  );
}

/** Sticky footer bar for long forms. */
export function FormActions({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-6 flex items-center justify-end gap-2 border-t border-stone-200 bg-white/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
      {children}
    </div>
  );
}

/* ───────────────────────── Key / value ───────────────────────── */

export function KV({ items, columns = 3 }: { items: [string, React.ReactNode][]; columns?: 1 | 2 | 3 }) {
  const cols = { 1: "", 2: "sm:grid-cols-2", 3: "sm:grid-cols-3" }[columns];
  return (
    <dl className={`grid grid-cols-2 gap-x-6 gap-y-4 text-sm ${cols}`}>
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="eyebrow text-[10px] text-muted">{k}</dt>
          <dd className="mt-0.5 font-medium break-words text-stone-900">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
export { KV as KeyValue };

/* ───────────────────────── Stepper ───────────────────────── */

export function Stepper({
  steps,
  current,
  failed,
}: {
  steps: { key: string; label: string; meta?: React.ReactNode }[];
  /** Key of the active step; earlier steps render as done. Pass a key past the end (or "DONE") for all done. */
  current: string;
  failed?: boolean;
}) {
  const idx = steps.findIndex((s) => s.key === current);
  const active = idx === -1 ? steps.length : idx;
  return (
    <ol className="flex flex-wrap items-start gap-y-3">
      {steps.map((s, i) => {
        const done = i < active;
        const isCurrent = i === active;
        return (
          <li key={s.key} className="flex min-w-0 flex-1 items-start">
            <div className="flex flex-col items-center gap-1.5 px-1 text-center">
              <span
                className={`grid size-7 place-items-center rounded-full text-xs font-semibold ring-1 ring-inset ${
                  done
                    ? "bg-ink text-white ring-ink"
                    : isCurrent
                      ? failed
                        ? "bg-red-50 text-red-700 ring-red-300"
                        : "bg-gold-50 text-gold-700 ring-gold-400"
                      : "bg-white text-stone-400 ring-stone-200"
                }`}
              >
                {done ? <Check size={14} aria-hidden /> : i + 1}
              </span>
              <span className={`text-xs ${isCurrent ? "font-semibold text-stone-900" : done ? "text-stone-700" : "text-stone-400"}`}>
                {s.label}
              </span>
              {s.meta && <span className="text-[11px] text-stone-500">{s.meta}</span>}
            </div>
            {i < steps.length - 1 && (
              <span className={`mt-3.5 h-px min-w-4 flex-1 ${done ? "bg-stone-900" : "bg-stone-200"}`} aria-hidden />
            )}
          </li>
        );
      })}
    </ol>
  );
}
