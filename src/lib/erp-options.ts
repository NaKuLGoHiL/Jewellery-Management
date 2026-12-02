import "server-only";
import type { VoucherType } from "@prisma/client";
import { db } from "./db";
import { company, n } from "./erp";
import { currentRates } from "./pricing";

/** Dropdown data for the voucher editor. */
export async function editorOptions(type: VoucherType) {
  const [series, accounts, locations, raws, variants, rates, co] = await Promise.all([
    db.voucherSeries.findMany({ where: { type, active: true }, orderBy: { name: "asc" } }),
    db.account.findMany({ where: { active: true }, orderBy: { name: "asc" }, include: { group: true } }),
    db.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.rawMaterial.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.productVariant.findMany({ where: { active: true }, include: { product: true }, orderBy: { sku: "asc" } }),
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
