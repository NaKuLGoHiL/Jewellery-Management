import "server-only";
import { db } from "@/lib/db";
import { TOUCH, n } from "@/lib/erp";
import { currentRates } from "@/lib/pricing";
import { emptyLine, type ItemLine } from "@/lib/voucher-calc";

/** Builds a priced voucher line for a tagged piece at today's rates. */
export async function lineForTag(tag: string, rates?: Map<string, number>) {
  const item = await db.inventoryItem.findFirst({
    where: { OR: [{ tagNumber: tag.trim().toUpperCase() }, { rfid: tag.trim() }] },
    include: { location: true, variant: { include: { stones: true, product: true } } },
  });
  if (!item) return null;
  const p = item.variant.product;
  rates ??= await currentRates();
  const rate = rates.get(`${p.metalType}|${p.purity}`) ?? 0;
  const dia = item.variant.stones.filter((s) => s.type === "DIAMOND");
  const gem = item.variant.stones.filter((s) => s.type === "GEMSTONE");
  const diaW = dia.reduce((s, x) => s + n(x.caratWeight), 0);
  const diaRate = diaW ? dia.reduce((s, x) => s + n(x.ratePerCarat) * n(x.caratWeight), 0) / diaW : 0;
  const line: ItemLine = {
    ...emptyLine(),
    itemId: item.id,
    tagNumber: item.tagNumber,
    description: `${p.name}${item.variant.size ? ` (${item.variant.size})` : ""}`,
    hsn: p.hsnCode,
    purity: p.purity,
    grossWeight: n(item.grossWeight),
    netWeight: n(item.netWeight),
    lessWeight: Math.max(0, n(item.grossWeight) - n(item.netWeight)),
    touch: TOUCH[p.purity] ?? 0,
    diamondCts: n(item.diamondCts) || diaW,
    stoneCts: n(item.stoneCts) || gem.reduce((s, x) => s + n(x.caratWeight), 0),
    metalRate: rate,
    labourRate: n(p.makingChargeValue),
    labourOn: p.makingChargeType === "PER_GRAM" ? "WT" : p.makingChargeType === "PERCENT" ? "PCT" : "FIX",
    diamondRate: Math.round(diaRate),
    stoneValue: Math.round(gem.reduce((s, x) => s + n(x.caratWeight) * n(x.ratePerCarat), 0)),
  };
  return { item, line };
}
