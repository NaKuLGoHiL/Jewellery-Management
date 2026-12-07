import "server-only";
import type { VoucherType } from "@prisma/client";
import { db } from "./db";
import { company, n } from "./erp";
import { currentRates } from "./pricing";
import { FINANCE_TYPES } from "./voucher-calc";

/** Dropdown data for the voucher editor. */
export async function editorOptions(type: VoucherType) {
  // Only load the big lists a voucher type actually shows: the party is a type-ahead picker now,
  // so the full account list is needed only for journal-style lines.
  const finance = FINANCE_TYPES.includes(type);
  const raw = ["PURCHASE", "PURCHASE_RETURN", "ISSUE", "RECEIVE", "STOCK_JOURNAL"].includes(type);
  const sku = type === "PURCHASE" || type === "RECEIVE";
  const [series, accounts, locations, raws, variants, rates, co] = await Promise.all([
    db.voucherSeries.findMany({ where: { type, active: true }, orderBy: { name: "asc" }, select: { name: true } }),
    db.account.findMany({
      where: { active: true, ...(!finance && { kind: { in: ["CASH", "BANK"] } }) },
      orderBy: { name: "asc" },
      select: { id: true, name: true, kind: true, stateCode: true, tcsPct: true },
    }),
    db.location.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    raw ? db.rawMaterial.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, unit: true, purity: true } }) : [],
    sku
      ? db.productVariant.findMany({ where: { active: true }, select: { id: true, sku: true, size: true, product: { select: { name: true, purity: true } } }, orderBy: { sku: "asc" } })
      : [],
    currentRates(),
    company(),
  ]);
  const purityRates: Record<string, number> = {};
  for (const [k, v] of rates) purityRates[k.split("|")[1]] = v;
  const isCash = (k: string) => k === "CASH" || k === "BANK";
  return {
    series: series.map((s) => s.name),
    accounts: accounts
      .filter((a) => !isCash(a.kind))
      .map((a) => ({ id: a.id, name: a.name, kind: a.kind, stateCode: a.stateCode, tcsPct: n(a.tcsPct) })),
    cashBank: accounts.filter((a) => isCash(a.kind)).map((a) => ({ id: a.id, name: a.name })),
    locations: locations.map((l) => ({ id: l.id, name: l.name })),
    rawMaterials: raws.map((r) => ({ id: r.id, name: `${r.name} (${r.unit})`, extra: r.purity ?? undefined })),
    variants: variants.map((v) => ({ id: v.id, name: `${v.sku} · ${v.product.name}${v.size ? ` ${v.size}` : ""}`, extra: v.product.purity })),
    rates: purityRates,
    companyState: co.stateCode,
  };
}
