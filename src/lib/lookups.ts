import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { balances, company, n } from "@/lib/erp";
import { money } from "@/lib/format";
import { currentRates } from "@/lib/pricing";
import { lineForTag } from "@/lib/tag-line";

/**
 * One place that knows how to turn "the thing the user picked" into ready-to-use form values.
 * Every form autofill and type-ahead picker goes through here, so a product / account / tag
 * entered once is fetched everywhere it is needed.
 */

export type Value = string | number | boolean | null;
export type Prefill = {
  /** Field values keyed by base field name (a form's `purity` or `purity[]` both match "purity"). */
  fields: Record<string, Value>;
  /** Display labels for picker fields, keyed by field name ("accountId" → "Kavita Nair"). */
  labels?: Record<string, string>;
  /** Where the values came from, shown as a small grey hint. */
  hint?: string;
  /** One-line context (balance, stock, credit) shown under the picker. */
  summary?: string;
  /** Non-blocking warning (over credit limit, item not in stock…). */
  warn?: string;
  /** Repeating rows (purchase request → PO lines). */
  rows?: Record<string, Value>[];
};
export type Option = { id: string; label: string; sub?: string };

export const SEARCH_KINDS = ["customer", "supplier", "karigar", "party", "account", "product", "design", "rawMaterial", "salesOrderLine", "purchaseRequest", "variant"] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];

const ci = (q: string) => ({ contains: q, mode: "insensitive" as const });
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const r2 = (v: number) => Math.round(v * 100) / 100;
const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/* ───────────────────────── Type-ahead search ───────────────────────── */

export async function search(kind: SearchKind, raw: string): Promise<Option[]> {
  const q = raw.trim();
  const take = 10;
  switch (kind) {
    case "customer":
    case "supplier":
    case "karigar":
    case "party":
    case "account": {
      const kinds: Prisma.AccountWhereInput =
        kind === "customer" ? { kind: "CUSTOMER" }
        : kind === "supplier" ? { kind: { in: ["SUPPLIER", "KARIGAR"] } }
        : kind === "karigar" ? { kind: "KARIGAR" }
        : kind === "party" ? { kind: { in: ["CUSTOMER", "SUPPLIER", "KARIGAR"] } }
        : { kind: { notIn: ["CASH", "BANK"] } };
      const digits = q.replace(/\D/g, "");
      const rows = await db.account.findMany({
        where: {
          active: true,
          ...kinds,
          ...(q && {
            OR: [
              { name: ci(q) },
              { code: ci(q) },
              { gstin: ci(q) },
              ...(digits.length >= 3 ? [{ mobile: { contains: digits } }, { phone: { contains: digits } }] : []),
            ],
          }),
        },
        select: { id: true, name: true, mobile: true, phone: true, city: true, kind: true, gstin: true },
        orderBy: { name: "asc" },
        take,
      });
      return rows.map((a) => ({
        id: a.id,
        label: a.name,
        sub: [a.mobile ?? a.phone, a.city, a.gstin, kind === "party" || kind === "account" ? a.kind?.toLowerCase() : null].filter(Boolean).join(" · "),
      }));
    }
    case "product": {
      const rows = await db.product.findMany({
        where: { status: "ACTIVE", ...(q && { OR: [{ code: ci(q) }, { name: ci(q) }] }) },
        select: { id: true, code: true, name: true, purity: true, metalType: true, variants: { select: { netWeight: true }, take: 1 } },
        orderBy: { name: "asc" },
        take,
      });
      return rows.map((p) => ({
        id: p.id,
        label: `${p.code} · ${p.name}`,
        sub: [`${p.metalType.toLowerCase()} ${p.purity}`, p.variants[0] ? `${n(p.variants[0].netWeight).toFixed(3)} g` : null].filter(Boolean).join(" · "),
      }));
    }
    case "design": {
      const rows = await db.design.findMany({
        where: { status: "APPROVED", ...(q && { OR: [{ designCode: ci(q) }, { name: ci(q) }, { styleNo: ci(q) }] }) },
        select: { id: true, designCode: true, name: true, purity: true, category: { select: { name: true } } },
        orderBy: { designCode: "asc" },
        take,
      });
      return rows.map((d) => ({ id: d.id, label: `${d.designCode} · ${d.name}`, sub: [d.category.name, d.purity].filter(Boolean).join(" · ") }));
    }
    case "rawMaterial": {
      const rows = await db.rawMaterial.findMany({
        where: { active: true, ...(q && { OR: [{ code: ci(q) }, { name: ci(q) }] }) },
        select: { id: true, code: true, name: true, unit: true, purity: true },
        orderBy: { name: "asc" },
        take,
      });
      return rows.map((r) => ({ id: r.id, label: r.name, sub: [r.code, r.unit, r.purity].filter(Boolean).join(" · ") }));
    }
    case "salesOrderLine": {
      const rows = await db.salesOrderItem.findMany({
        where: {
          order: {
            status: { in: ["CONFIRMED", "IN_PRODUCTION"] },
            ...(q && { OR: [{ orderNo: ci(q) }, { account: { name: ci(q) } }] }),
          },
        },
        select: { id: true, description: true, purity: true, pcs: true, order: { select: { orderNo: true, account: { select: { name: true } } } } },
        orderBy: { order: { orderDate: "desc" } },
        take,
      });
      return rows.map((l) => ({ id: l.id, label: `${l.order.orderNo} · ${l.description}`, sub: `${l.order.account.name} · ${l.purity} · ${l.pcs} pc` }));
    }
    case "variant": {
      const rows = await db.productVariant.findMany({
        where: { active: true, ...(q && { OR: [{ sku: ci(q) }, { product: { name: ci(q) } }, { product: { code: ci(q) } }] }) },
        select: { id: true, sku: true, size: true, netWeight: true, product: { select: { name: true, purity: true } } },
        orderBy: { sku: "asc" },
        take,
      });
      return rows.map((v) => ({ id: v.id, label: `${v.sku} · ${v.product.name}${v.size ? ` ${v.size}` : ""}`, sub: `${v.product.purity} · ${n(v.netWeight).toFixed(3)} g` }));
    }
    case "purchaseRequest": {
      const rows = await db.purchaseRequest.findMany({
        where: { status: { in: ["PENDING", "APPROVED"] }, ...(q && { prNo: ci(q) }) },
        select: { id: true, prNo: true, reason: true, _count: { select: { items: true } } },
        orderBy: { createdAt: "desc" },
        take,
      });
      return rows.map((r) => ({ id: r.id, label: r.prNo, sub: `${r._count.items} line(s)${r.reason ? ` · ${r.reason}` : ""}` }));
    }
  }
}

/* ───────────────────────── Prefill ───────────────────────── */

export const PREFILL_KINDS = ["product", "design", "account", "tag", "voucher", "salesOrderLine", "purchaseRequest", "rawMaterial", "karigar", "rate", "exchange", "variant"] as const;
export type PrefillKind = (typeof PREFILL_KINDS)[number];

export async function prefill(kind: PrefillKind, key: string, ctx: Record<string, string> = {}): Promise<Prefill | null> {
  const k = key.trim();
  if (!k) return null;
  switch (kind) {
    case "product":
      return productPrefill(k);
    case "design":
      return designPrefill(k);
    case "account":
      return accountPrefill(k);
    case "tag":
      return tagPrefill(k);
    case "voucher":
      return voucherPrefill(k);
    case "salesOrderLine":
      return salesOrderLinePrefill(k);
    case "purchaseRequest":
      return purchaseRequestPrefill(k);
    case "rawMaterial":
      return rawMaterialPrefill(k);
    case "karigar":
      return karigarPrefill(k, ctx.purity);
    case "rate":
      return ratePrefill(k, ctx.metal);
    case "exchange":
      return exchangePrefill(k, ctx.purity);
    case "variant":
      return variantPrefill(k);
  }
}

/** Making charge expressed per gram, whatever the product's charge type. */
function labourPerGram(type: string, value: number, net: number, rate: number) {
  if (type === "PER_GRAM") return value;
  if (type === "PERCENT") return r2((rate * value) / 100);
  return net ? r2(value / net) : 0;
}

export async function productPrefill(idOrCode: string): Promise<Prefill | null> {
  const p = await db.product.findFirst({
    where: { OR: [{ id: idOrCode }, { code: idOrCode.toUpperCase() }] },
    include: {
      design: { select: { id: true, designCode: true, name: true } },
      variants: { where: { active: true }, include: { stones: true }, orderBy: { createdAt: "asc" }, take: 1 },
    },
  });
  if (!p) return null;
  const v = p.variants[0];
  const [rates, stock] = await Promise.all([
    currentRates(),
    db.inventoryItem.groupBy({ by: ["locationId"], where: { status: "IN_STOCK", variant: { productId: p.id } }, _count: true }),
  ]);
  const locs = stock.length ? await db.location.findMany({ where: { id: { in: stock.map((s) => s.locationId) } }, select: { id: true, name: true } }) : [];
  const rate = rates.get(`${p.metalType}|${p.purity}`) ?? 0;
  const net = v ? n(v.netWeight) : 0;
  const dia = v?.stones.filter((s) => s.type === "DIAMOND") ?? [];
  const diaCts = dia.reduce((s, x) => s + n(x.caratWeight), 0);
  const diaRate = diaCts ? dia.reduce((s, x) => s + n(x.caratWeight) * n(x.ratePerCarat), 0) / diaCts : 0;
  const inStock = stock.reduce((s, x) => s + x._count, 0);
  return {
    fields: {
      productId: p.id,
      description: `${p.name}${v?.size ? ` (${v.size})` : ""}`,
      name: p.name,
      itemName: p.name,
      designId: p.design?.id ?? null,
      categoryId: p.categoryId,
      collectionId: p.collectionId,
      metalType: p.metalType,
      purity: p.purity,
      size: v?.size ?? null,
      grossWeight: v ? r3(n(v.grossWeight)) : null,
      netWeight: v ? r3(net) : null,
      targetNetWt: v ? r3(net) : null,
      diamondCts: diaCts ? r3(diaCts) : null,
      targetDiaCts: diaCts ? r3(diaCts) : null,
      diaRate: diaRate ? Math.round(diaRate) : null,
      rate: rate || null,
      labour: labourPerGram(p.makingChargeType, n(p.makingChargeValue), net, rate),
      makingChargeType: p.makingChargeType,
      makingChargeValue: n(p.makingChargeValue),
      hsnCode: p.hsnCode,
    },
    labels: { productId: `${p.code} · ${p.name}`, ...(p.design && { designId: `${p.design.designCode} · ${p.design.name}` }) },
    hint: `from product ${p.code}${rate ? ` · ${p.purity} ₹${rate.toLocaleString("en-IN")}/g today` : ""}`,
    summary: inStock ? `${inStock} in stock: ${stock.map((s) => `${locs.find((l) => l.id === s.locationId)?.name ?? "?"} ${s._count}`).join(", ")}` : "None in stock",
    warn: rate ? undefined : `No ${p.purity} rate set for today. Set today's bhav first.`,
  };
}

export async function designPrefill(id: string): Promise<Prefill | null> {
  const d = await db.design.findFirst({
    where: { OR: [{ id }, { designCode: id.toUpperCase() }] },
    include: { stones: true, category: { select: { name: true } } },
  });
  if (!d) return null;
  const net = n(d.cadGoldWt) || n(d.approxGoldWt);
  const stoneCts = d.stones.filter((s) => s.stoneType.toUpperCase().includes("DIAMOND")).reduce((s, x) => s + n(x.carats), 0);
  const dia = n(d.cadDiaCts) || n(d.approxDiaCts) || stoneCts;
  return {
    fields: {
      designId: d.id,
      name: d.name,
      itemName: d.name,
      description: d.description ?? d.name,
      categoryId: d.categoryId,
      collectionId: d.collectionId,
      purity: d.purity,
      netWeight: net ? r3(net) : null,
      targetNetWt: net ? r3(net) : null,
      diamondCts: dia ? r3(dia) : null,
      targetDiaCts: dia ? r3(dia) : null,
      size: d.sizeSpec,
      instructions: d.specialRemarks,
    },
    labels: { designId: `${d.designCode} · ${d.name}` },
    hint: `from design ${d.designCode}`,
    summary: [d.category.name, d.purity, net ? `${net.toFixed(3)} g gold` : null, dia ? `${dia.toFixed(3)} ct dia` : null].filter(Boolean).join(" · "),
  };
}

export async function accountPrefill(id: string): Promise<Prefill | null> {
  const a = await db.account.findUnique({
    where: { id },
    select: {
      id: true, name: true, mobile: true, phone: true, email: true, gstin: true, pan: true, stateCode: true, stateName: true, city: true,
      creditDays: true, creditLimit: true, discountPct: true, loyaltyPoints: true, kind: true, tcsPct: true,
    },
  });
  if (!a) return null;
  const [bal, co] = await Promise.all([balances([a.id]), company()]);
  const b = bal.get(a.id)?.amount ?? 0;
  const limit = n(a.creditLimit);
  const due = a.creditDays > 0 ? isoDay(new Date(Date.now() + a.creditDays * 86400_000)) : null;
  const inter = !!a.stateCode && a.stateCode !== co.stateCode;
  const bits = [
    b ? `Balance ${money(Math.abs(b))} ${b > 0 ? "Dr" : "Cr"}` : "No balance",
    limit ? `credit limit ${money(limit)} (${Math.round((Math.max(0, b) / limit) * 100)}% used)` : null,
    a.creditDays ? `${a.creditDays} days credit` : null,
    n(a.discountPct) ? `${n(a.discountPct)}% discount` : null,
    a.loyaltyPoints ? `${a.loyaltyPoints} pts` : null,
    a.stateCode ? (inter ? "inter-state (IGST)" : "intra-state (CGST+SGST)") : null,
  ].filter(Boolean);
  return {
    fields: {
      accountId: a.id,
      mobile: a.mobile ?? a.phone,
      partyPhone: a.mobile ?? a.phone,
      gstin: a.gstin,
      stateCode: a.stateCode,
      creditDays: a.creditDays,
      discountPct: n(a.discountPct),
      dueDate: due,
      tcsPct: n(a.tcsPct),
      interState: inter,
      balance: b,
      creditLimit: limit,
    },
    labels: { accountId: a.name },
    hint: `from account ${a.name}`,
    summary: bits.join(" · "),
    warn: limit && b > limit ? `Over credit limit by ${money(b - limit)}` : undefined,
  };
}

/** Tag → the piece, and (if it was sold) who bought it. Used by repair, exchange and voucher lines. */
export async function tagPrefill(tag: string): Promise<Prefill | null> {
  const t = await lineForTag(tag);
  if (!t) return null;
  const { item, line } = t;
  const sale = await db.voucherItem.findFirst({
    where: { itemId: item.id, voucher: { type: "SALE", status: "POSTED" } },
    orderBy: { voucher: { date: "desc" } },
    select: { metalRate: true, voucher: { select: { number: true, date: true, partyName: true, partyPhone: true, account: { select: { id: true, name: true, code: true, mobile: true } } } } },
  });
  const buyer = sale?.voucher.account && sale.voucher.account.code !== "CASH_CUSTOMER" ? sale.voucher.account : null;
  return {
    fields: {
      ourTag: item.tagNumber,
      originalTag: item.tagNumber,
      tagNumber: item.tagNumber,
      itemName: item.variant.product.name,
      description: line.description,
      purity: line.purity ?? null,
      grossWeight: r3(line.grossWeight),
      grossWeightIn: r3(line.grossWeight),
      netWeight: r3(line.netWeight),
      netWeightIn: r3(line.netWeight),
      diamondCts: line.diamondCts ? r3(line.diamondCts) : null,
      touch: line.touch,
      ...(buyer && { accountId: buyer.id, mobile: buyer.mobile }),
      ...(!buyer && sale && { customerName: sale.voucher.partyName, mobile: sale.voucher.partyPhone }),
    },
    labels: buyer ? { accountId: buyer.name } : undefined,
    hint: `from tag ${item.tagNumber}`,
    summary: [
      `${item.variant.product.name} · ${line.purity} · ${line.netWeight.toFixed(3)} g`,
      item.status === "SOLD" && sale ? `sold on ${sale.voucher.number} (${sale.voucher.date.toLocaleDateString("en-IN")}) to ${buyer?.name ?? sale.voucher.partyName ?? "walk-in"}` : `${item.status.replace("_", " ").toLowerCase()} at ${item.location.name}`,
    ].join(" · "),
  };
}

/** Voucher number or online order number → party and refundable amount. */
export async function voucherPrefill(ref: string): Promise<Prefill | null> {
  const no = ref.trim();
  const refunded = async () =>
    n((await db.refund.aggregate({ where: { sourceRef: { equals: no, mode: "insensitive" }, status: { not: "REJECTED" } }, _sum: { amount: true } }))._sum.amount ?? 0);
  const v = await db.voucher.findFirst({
    where: { number: { equals: no, mode: "insensitive" } },
    select: { number: true, total: true, date: true, partyName: true, account: { select: { id: true, name: true, code: true } }, settlements: { select: { mode: true, amount: true }, orderBy: { amount: "desc" }, take: 1 } },
  });
  if (v) {
    const done = await refunded();
    const left = Math.max(0, n(v.total) - done);
    const acc = v.account && v.account.code !== "CASH_CUSTOMER" ? v.account : null;
    const mode = v.settlements[0]?.mode;
    return {
      fields: {
        sourceRef: v.number,
        amount: r2(left),
        ...(acc && { accountId: acc.id }),
        ...(mode && ["CASH", "UPI", "CARD", "BANK", "CHEQUE"].includes(mode) && { mode: mode === "CHEQUE" ? "BANK" : mode }),
      },
      labels: acc ? { accountId: acc.name } : undefined,
      hint: `from voucher ${v.number}`,
      summary: `${acc?.name ?? v.partyName ?? "Walk-in"} · billed ${money(v.total)} on ${v.date.toLocaleDateString("en-IN")}${done ? ` · already refunded ${money(done)}` : ""}`,
      warn: left <= 0 ? "Nothing left to refund on this bill." : undefined,
    };
  }
  const o = await db.order.findFirst({
    where: { orderNumber: { equals: no, mode: "insensitive" } },
    select: { orderNumber: true, total: true, createdAt: true, shippingName: true, customerId: true },
  });
  if (!o) return null;
  const done = await refunded();
  const acc = o.customerId ? await db.account.findFirst({ where: { customerId: o.customerId }, select: { id: true, name: true } }) : null;
  const left = Math.max(0, n(o.total) - done);
  return {
    fields: { sourceRef: o.orderNumber, amount: r2(left), ...(acc && { accountId: acc.id }) },
    labels: acc ? { accountId: acc.name } : undefined,
    hint: `from online order ${o.orderNumber}`,
    summary: `${acc?.name ?? o.shippingName} · paid ${money(o.total)} on ${o.createdAt.toLocaleDateString("en-IN")}${done ? ` · already refunded ${money(done)}` : ""}`,
    warn: left <= 0 ? "Nothing left to refund on this order." : undefined,
  };
}

export async function salesOrderLinePrefill(id: string): Promise<Prefill | null> {
  const l = await db.salesOrderItem.findUnique({
    where: { id },
    include: { order: { select: { id: true, orderNo: true, deliveryDate: true, account: { select: { name: true } } } } },
  });
  if (!l) return null;
  const [product, design] = await Promise.all([
    l.productId ? db.product.findUnique({ where: { id: l.productId }, select: { code: true, name: true, designId: true } }) : null,
    l.designId ? db.design.findUnique({ where: { id: l.designId }, select: { designCode: true, name: true } }) : null,
  ]);
  const pcs = Math.max(1, l.pcs);
  return {
    fields: {
      salesOrderId: l.order.id,
      salesOrderLineId: l.id,
      productId: l.productId,
      designId: l.designId ?? product?.designId ?? null,
      purity: l.purity,
      quantity: pcs,
      targetNetWt: n(l.netWeight) ? r3(n(l.netWeight) / pcs) : null,
      targetDiaCts: n(l.diamondCts) ? r3(n(l.diamondCts) / pcs) : null,
      dueDate: l.order.deliveryDate ? isoDay(l.order.deliveryDate) : null,
      instructions: [l.description, l.size && `Size ${l.size}`, l.remarks].filter(Boolean).join(" · "),
    },
    labels: {
      salesOrderId: `${l.order.orderNo} · ${l.order.account.name}`,
      salesOrderLineId: `${l.order.orderNo} · ${l.description}`,
      ...(product && { productId: `${product.code} · ${product.name}` }),
      ...(design && { designId: `${design.designCode} · ${design.name}` }),
    },
    hint: `from order ${l.order.orderNo}`,
    summary: `${l.order.account.name} · ${l.description} · ${l.purity} · ${pcs} pc${l.order.deliveryDate ? ` · deliver by ${l.order.deliveryDate.toLocaleDateString("en-IN")}` : ""}`,
  };
}

export async function rawMaterialPrefill(id: string): Promise<Prefill | null> {
  const r = await db.rawMaterial.findUnique({ where: { id }, select: { id: true, name: true, unit: true, purity: true, rate: true } });
  if (!r) return null;
  const last = await db.purchaseOrderItem.findFirst({
    where: { rawMaterialId: r.id },
    orderBy: { order: { createdAt: "desc" } },
    select: { rate: true, order: { select: { poNo: true, supplier: { select: { id: true, name: true } } } } },
  });
  const rate = last ? n(last.rate) : n(r.rate);
  return {
    fields: { rawMaterialId: r.id, description: r.name, unit: r.unit, rate: rate || null, purity: r.purity, ...(last && { supplierId: last.order.supplier.id }) },
    labels: { rawMaterialId: r.name, ...(last && { supplierId: last.order.supplier.name }) },
    hint: last ? `last bought on ${last.order.poNo} from ${last.order.supplier.name}` : `from raw material ${r.name}`,
  };
}

export async function purchaseRequestPrefill(id: string): Promise<Prefill | null> {
  const pr = await db.purchaseRequest.findUnique({
    where: { id },
    include: { items: { include: { rawMaterial: { select: { id: true, name: true, rate: true } } } } },
  });
  if (!pr) return null;
  const lastRates = await Promise.all(
    pr.items.map((i) =>
      i.rawMaterialId
        ? db.purchaseOrderItem.findFirst({ where: { rawMaterialId: i.rawMaterialId }, orderBy: { order: { createdAt: "desc" } }, select: { rate: true } })
        : null,
    ),
  );
  return {
    fields: { requestId: pr.id, locationId: pr.locationId, expectedDate: pr.neededBy ? isoDay(pr.neededBy) : null },
    labels: { requestId: pr.prNo },
    rows: pr.items.map((i, k) => ({
      rawMaterialId: i.rawMaterialId,
      rawMaterialIdLabel: i.rawMaterial?.name ?? null,
      description: i.description,
      quantity: n(i.quantity),
      unit: i.unit,
      rate: lastRates[k] ? n(lastRates[k]!.rate) : i.rawMaterial ? n(i.rawMaterial.rate) || null : null,
    })),
    hint: `${pr.items.length} line(s) copied from ${pr.prNo}`,
  };
}

/** Karigar's usual terms: last job card for the same purity, else any purity, else the standard. */
export async function karigarPrefill(karigarId: string, purity?: string): Promise<Prefill | null> {
  const pick = { labourRate: true, allowedLossPct: true, touch: true, jobNo: true, purity: true } as const;
  const last =
    (purity && (await db.jobCard.findFirst({ where: { karigarId, purity }, orderBy: { createdAt: "desc" }, select: pick }))) ||
    (await db.jobCard.findFirst({ where: { karigarId }, orderBy: { createdAt: "desc" }, select: pick }));
  if (!last) return { fields: {}, hint: "No earlier job cards for this karigar" };
  return {
    fields: { labourRate: n(last.labourRate), allowedLossPct: n(last.allowedLossPct), touch: n(last.touch) || null },
    hint: `karigar's terms on ${last.jobNo} (${last.purity})`,
  };
}

export async function ratePrefill(purity: string, metal?: string): Promise<Prefill | null> {
  const rates = await currentRates();
  const key = metal ? `${metal}|${purity}` : [...rates.keys()].find((k) => k.endsWith(`|${purity}`));
  const rate = key ? rates.get(key) : undefined;
  if (!rate) return { fields: {}, warn: `No ${purity} rate set for today. Set today's bhav first.` };
  return { fields: { metalRate: rate, rate }, hint: `today's ${purity} rate` };
}

/** Exchange / buyback percentages from settings, plus today's rate for the purity. */
export async function exchangePrefill(kind: string, purity?: string): Promise<Prefill | null> {
  const co = await company();
  const buyback = kind.toUpperCase().includes("BUY");
  const fields: Record<string, Value> = {
    metalPct: n(buyback ? co.buybackGoldPct : co.exchangeGoldPct),
    diamondPct: n(buyback ? co.buybackDiamondPct : co.exchangeDiamondPct),
  };
  if (purity) {
    const r = await ratePrefill(purity);
    Object.assign(fields, r?.fields ?? {});
  }
  return { fields, hint: `${buyback ? "buyback" : "exchange"} % from settings${purity ? ` · today's ${purity} rate` : ""}` };
}

/** A SKU's standard weights (per piece), e.g. for recording an arrival. */
export async function variantPrefill(id: string): Promise<Prefill | null> {
  const v = await db.productVariant.findUnique({
    where: { id },
    select: { id: true, sku: true, size: true, grossWeight: true, netWeight: true, product: { select: { name: true, purity: true } }, stones: { select: { type: true, caratWeight: true } } },
  });
  if (!v) return null;
  const dia = v.stones.filter((x) => x.type === "DIAMOND").reduce((s, x) => s + n(x.caratWeight), 0);
  return {
    fields: { variantId: v.id, grossWeight: r3(n(v.grossWeight)), netWeight: r3(n(v.netWeight)), diamondCts: dia ? r3(dia) : null, purity: v.product.purity, size: v.size },
    labels: { variantId: `${v.sku} · ${v.product.name}` },
    hint: `standard weights of ${v.sku}`,
  };
}
