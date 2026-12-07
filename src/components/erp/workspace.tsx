import Link from "next/link";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";

/* ─────────── Card shell ─────────── */

export function Card({
  title,
  actions,
  children,
  className = "",
}: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`card p-6 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-[17px] font-bold text-ink">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

/* ─────────── Segmented pill links (All / Pending / Done) ─────────── */

export function Segmented({
  options,
  current,
  hrefFor,
  label,
}: {
  options: { value: string; label: string }[];
  current: string;
  hrefFor: (value: string) => string;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = o.value === current;
        return (
          <Link
            key={o.value}
            href={hrefFor(o.value)}
            scroll={false}
            aria-current={on ? "true" : undefined}
            className={`inline-flex h-8 items-center rounded-xl px-3 text-[13px] font-medium transition-colors ${
              on
                ? "bg-[var(--erp-primary-soft)] text-[var(--erp-primary-strong)]"
                : "border border-[var(--erp-line)] text-stone-600 hover:border-stone-300 hover:text-ink"
            }`}
          >
            {o.label}
          </Link>
        );
      })}
    </div>
  );
}

/* ─────────── Onyx hero card ─────────── */

export function HeroCard({
  value,
  valueMuted,
  caption,
  action,
  progress,
  icon: Icon,
}: {
  value: string;
  valueMuted?: string;
  caption: React.ReactNode;
  action?: { href: string; label: string; icon?: LucideIcon };
  progress?: number;
  icon: LucideIcon;
}) {
  const ActionIcon = action?.icon;
  const pct = Math.max(0, Math.min(1, progress ?? 0));
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-[image:var(--erp-hero)] p-7 text-white shadow-[0_20px_40px_-18px_rgb(30_26_22/0.45)]">
      <Icon aria-hidden strokeWidth={1.4} className="pointer-events-none absolute -top-2 right-6 size-40 text-[var(--erp-champagne)]/25" />
      <p className="erp-display relative text-[46px] leading-none text-[var(--erp-champagne)] tabular-nums md:text-[50px]">
        {value}
        {valueMuted && <span className="text-[var(--erp-champagne)]/55">{valueMuted}</span>}
      </p>
      <p className="relative mt-3 text-[15px] text-[#f8f4ec]/90">{caption}</p>
      {action && (
        <Link
          href={action.href}
          className="relative mt-5 inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--erp-champagne)]/70 px-4 text-[14px] font-semibold text-[var(--erp-champagne)] transition-colors hover:bg-[var(--erp-champagne)] hover:text-[var(--erp-onyx)]"
        >
          {ActionIcon && <ActionIcon size={17} aria-hidden />}
          {action.label}
        </Link>
      )}
      {progress !== undefined && (
        <div
          className="relative mt-7 h-2.5 overflow-hidden rounded-full bg-white/12"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pct * 100)}
        >
          <div className="erp-bar h-full rounded-full bg-gradient-to-r from-[var(--erp-champagne)] to-[#c9a45c]" style={{ width: `${pct * 100}%` }} />
        </div>
      )}
    </section>
  );
}

/* ─────────── Quick action tile ─────────── */

export function QuickTile({
  href,
  label,
  icon: Icon,
  featured,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  featured?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`erp-tile flex aspect-square flex-col items-center justify-center gap-2.5 rounded-[22px] p-3 text-center ${
        featured
          ? "bg-[var(--erp-accent)] text-white shadow-[0_14px_30px_-14px_rgb(31_90_74/0.55)]"
          : "border border-[var(--erp-line)] bg-[var(--erp-surface)] text-ink hover:border-[var(--erp-primary)]/40"
      }`}
    >
      <Icon size={26} strokeWidth={1.6} aria-hidden className={featured ? "text-[var(--erp-champagne)]" : "text-[var(--erp-primary)]"} />
      <span className="text-[14px] leading-tight font-semibold">{label}</span>
    </Link>
  );
}

/* ─────────── Ring / donut stat ─────────── */

export function RingStat({
  segments,
  centerTitle,
  centerSub,
  callout,
  size = 180,
}: {
  segments: { value: number; color: string; label: string }[];
  centerTitle: string;
  centerSub?: string;
  callout?: string;
  size?: number;
}) {
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + Math.max(0, x.value), 0);
  let offset = 0;
  return (
    <div>
      <div className="relative mx-auto" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--erp-line)" strokeWidth={stroke} />
          {total > 0 &&
            segments.map((s) => {
              const len = (Math.max(0, s.value) / total) * c;
              const gap = segments.filter((x) => x.value > 0).length > 1 ? Math.min(6, len / 2) : 0;
              const el = (
                <circle
                  key={s.label}
                  className="erp-ring-seg"
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  strokeDasharray={`${Math.max(0, len - gap)} ${c}`}
                  strokeDashoffset={-offset}
                  style={{ ["--len" as string]: `${len}` }}
                />
              );
              offset += len;
              return el;
            })}
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center">
          <p className="text-[24px] leading-tight font-bold text-ink tabular-nums">{centerTitle}</p>
          {centerSub && <p className="mt-0.5 text-[12px] text-muted">{centerSub}</p>}
        </div>
        {callout && (
          <span className="absolute top-1/2 -left-3 -translate-y-1/2 rounded-full border border-[var(--erp-line)] bg-[var(--erp-surface)] px-2 py-0.5 text-[11px] font-semibold text-ink shadow-sm">
            {callout}
          </span>
        )}
      </div>
      <ul className="mt-5 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-[13px] text-stone-600">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: s.color }} aria-hidden />
            {s.label}
            <span className="font-semibold text-ink tabular-nums">{s.value.toLocaleString("en-IN")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ─────────── Mini calendar ─────────── */

export type CalendarEntry = { date: Date; title: string; href: string };

const DAY = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export function MiniCalendar({
  month,
  entries,
  hrefForMonth,
}: {
  /** Any date inside the month to show. */
  month: Date;
  entries: CalendarEntry[];
  hrefForMonth: (ym: string) => string;
}) {
  const y = month.getFullYear();
  const m = month.getMonth();
  const first = new Date(y, m, 1);
  const days = new Date(y, m + 1, 0).getDate();
  const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const prev = new Date(y, m - 1, 1);
  const next = new Date(y, m + 1, 1);
  const inMonth = entries.filter((e) => e.date.getFullYear() === y && e.date.getMonth() === m).sort((a, b) => +a.date - +b.date);
  const marked = new Set(inMonth.map((e) => e.date.getDate()));
  const today = new Date();
  const isToday = (d: number) => today.getFullYear() === y && today.getMonth() === m && today.getDate() === d;
  const cells: (number | null)[] = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];

  return (
    <div>
      <div className="mb-3 flex items-center justify-center gap-4 text-[14px] font-medium text-ink">
        <Link href={hrefForMonth(ym(prev))} scroll={false} aria-label="Previous month" className="grid size-7 place-items-center rounded-lg text-muted hover:bg-stone-100 hover:text-ink">
          <ChevronLeft size={16} aria-hidden />
        </Link>
        <span className="min-w-32 text-center">{first.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</span>
        <Link href={hrefForMonth(ym(next))} scroll={false} aria-label="Next month" className="grid size-7 place-items-center rounded-lg text-muted hover:bg-stone-100 hover:text-ink">
          <ChevronRight size={16} aria-hidden />
        </Link>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-[13px]">
        {DAY.map((d, i) => (
          <span key={d} className={`pb-1 text-[12px] ${i === 0 || i === 6 ? "text-stone-400" : "text-muted"}`}>
            {d}
          </span>
        ))}
        {cells.map((d, i) =>
          d === null ? (
            <span key={`e${i}`} />
          ) : (
            <span key={d} className="grid place-items-center">
              <span
                className={`grid size-8 place-items-center rounded-full tabular-nums ${
                  isToday(d)
                    ? "bg-[var(--erp-primary)] font-semibold text-[var(--erp-surface)]"
                    : marked.has(d)
                      ? "font-semibold text-[var(--erp-primary-strong)] ring-1 ring-[var(--erp-champagne)]"
                      : i % 7 === 0 || i % 7 === 6
                        ? "text-stone-400"
                        : "text-ink"
                }`}
              >
                {d}
              </span>
            </span>
          ),
        )}
      </div>
      <ul className="mt-4 divide-y divide-[var(--erp-line)]">
        {inMonth.slice(0, 5).map((e, i) => (
          <li key={e.href + i}>
            <Link
              href={e.href}
              className={`flex items-center gap-3 rounded-xl px-2 py-2 text-[14px] transition-colors hover:bg-stone-50 ${
                i === 0 ? "bg-[var(--erp-primary-soft)] text-[var(--erp-primary-strong)] hover:bg-[var(--erp-primary-soft)]" : "text-ink"
              }`}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full border border-current/30 text-[12px] font-semibold tabular-nums">
                {e.date.getDate()}
              </span>
              <span className="truncate">{e.title}</span>
            </Link>
          </li>
        ))}
        {inMonth.length === 0 && <li className="py-3 text-center text-[13px] text-muted">Nothing due this month.</li>}
      </ul>
    </div>
  );
}

/* ─────────── Feed sections ─────────── */

const FEED_TINT = {
  green: "bg-emerald-50 text-emerald-700",
  sky: "bg-sky-50 text-sky-700",
  slate: "bg-stone-50 text-stone-700",
};

export function FeedList({
  sections,
}: {
  sections: { title: string; tint: keyof typeof FEED_TINT; items: { label: string; href: string; meta?: string }[] }[];
}) {
  return (
    <div className="overflow-hidden rounded-3xl border border-[var(--erp-line)] bg-[var(--erp-surface)] shadow-[var(--erp-shadow)]">
      {sections.map((s, i) => (
        <details key={s.title} open={i === sections.length - 1 || undefined} className="group border-b border-[var(--erp-line)] last:border-0">
          <summary className={`flex cursor-pointer list-none items-center justify-between px-6 py-3.5 text-[13px] font-semibold tracking-[0.06em] uppercase ${FEED_TINT[s.tint]}`}>
            {s.title}
            <ChevronRight size={15} className="transition-transform group-open:rotate-90" aria-hidden />
          </summary>
          <ul className="divide-y divide-[var(--erp-line)] px-6 py-1">
            {s.items.map((it, j) => (
              <li key={it.href + j}>
                <Link href={it.href} className="flex items-baseline justify-between gap-3 py-2.5 text-[13.5px] text-stone-600 hover:text-[var(--erp-primary-strong)]">
                  <span className="truncate">{it.label}</span>
                  {it.meta && <span className="shrink-0 text-[12px] text-stone-400">{it.meta}</span>}
                </Link>
              </li>
            ))}
            {s.items.length === 0 && <li className="py-3 text-[13px] text-muted">Nothing yet.</li>}
          </ul>
        </details>
      ))}
    </div>
  );
}
