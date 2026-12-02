// Shared formatting helpers (safe for client and server).

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export const money = (v: unknown) => inr.format(Number(v ?? 0));
export const grams = (v: unknown) => `${Number(v ?? 0).toFixed(3)} g`;
export const date = (d: Date | string) =>
  new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
export const dateTime = (d: Date | string) =>
  new Date(d).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
export const label = (s: string) =>
  s
    .toLowerCase()
    .split("_")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");

/** Whole days elapsed since a date (request-time helper for server components). */
export const ageDays = (d: Date) => Math.floor((Date.now() - d.getTime()) / 86_400_000);
/** A date `days` from now (negative = in the past). */
export const fromNow = (days: number) => new Date(Date.now() + days * 86_400_000);
