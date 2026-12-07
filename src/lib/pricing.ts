import "server-only";
import type { MakingChargeType, MetalType, Prisma } from "@prisma/client";
import { db } from "./db";

export const GST_RATE = 0.03; // 3% GST on jewellery

export type PriceBreakdown = {
  ratePerGram: number;
  metalValue: number;
  makingCharge: number;
  stoneValue: number;
  price: number; // before tax
  tax: number;
  total: number;
};

const n = (v: Prisma.Decimal | number | string | null | undefined) => Number(v ?? 0);
const round = (v: number) => Math.round(v * 100) / 100;

/** Latest metal rate per gram for every metal/purity, keyed "GOLD|22K". */
export async function currentRates() {
  // Latest rate per metal + purity only (the table keeps the full history).
  const rates = await db.metalRate.findMany({
    orderBy: [{ metalType: "asc" }, { purity: "asc" }, { effectiveFrom: "desc" }],
    distinct: ["metalType", "purity"],
    select: { metalType: true, purity: true, ratePerGram: true },
  });
  const map = new Map<string, number>();
  for (const r of rates) {
    const k = `${r.metalType}|${r.purity}`;
    if (!map.has(k)) map.set(k, n(r.ratePerGram));
  }
  return map;
}

export function computePrice(
  rates: Map<string, number>,
  product: {
    metalType: MetalType;
    purity: string;
    makingChargeType: MakingChargeType;
    makingChargeValue: Prisma.Decimal | number;
  },
  netWeight: Prisma.Decimal | number,
  stones: { caratWeight: Prisma.Decimal | number; ratePerCarat: Prisma.Decimal | number }[],
): PriceBreakdown {
  const ratePerGram = rates.get(`${product.metalType}|${product.purity}`) ?? 0;
  const weight = n(netWeight);
  const metalValue = round(weight * ratePerGram);
  const mc = n(product.makingChargeValue);
  const makingCharge = round(
    product.makingChargeType === "PER_GRAM"
      ? weight * mc
      : product.makingChargeType === "PERCENT"
        ? (metalValue * mc) / 100
        : mc,
  );
  const stoneValue = round(stones.reduce((s, st) => s + n(st.caratWeight) * n(st.ratePerCarat), 0));
  const price = round(metalValue + makingCharge + stoneValue);
  const tax = round(price * GST_RATE);
  return { ratePerGram, metalValue, makingCharge, stoneValue, price, tax, total: round(price + tax) };
}
