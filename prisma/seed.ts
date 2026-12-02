/* Demo data for the jewellery platform prototype. Safe to re-run: it wipes and reloads. */
import { PrismaClient, type MakingChargeType, type MetalType, type StoneType } from "@prisma/client";
import bcrypt from "bcryptjs";
import path from "node:path";
import { rmSync } from "node:fs";
import { PERMISSIONS } from "../src/lib/permissions";
import { renderSvg, writeSvg, type ArtSpec } from "./art";
import { seedErp } from "./seed-erp";

const db = new PrismaClient();
const PUBLIC = path.join(__dirname, "..", "public");

/** Artwork used as product photography / design renders, keyed by name. */
const ART: Record<string, ArtSpec> = {
  "Lakshmi Temple Necklace": { kind: "necklace-temple", metal: "gold", gem: "ruby" },
  "Solitaire Halo Ring": { kind: "ring-solitaire", metal: "gold", gem: "diamond" },
  "Peacock Jhumka": { kind: "earring-jhumka", metal: "gold", gem: "emerald", accent: "ruby" },
  "Infinity Diamond Bangle": { kind: "bangle-tennis", metal: "rose" },
  "Mughal Polki Choker": { kind: "necklace-polki", metal: "gold", gem: "polki", accent: "ruby" },
  "Minimal Bar Pendant": { kind: "pendant-bar", metal: "gold" },
  "Geometric Cuff": { kind: "bangle-filigree", metal: "silver" },
  "Classic Gold Bangle Pair": { kind: "bangle-pair", metal: "gold" },
  "Diamond Tennis Bracelet Bangle": { kind: "bangle-tennis", metal: "white" },
  "Everyday Diamond Studs": { kind: "earring-stud", metal: "white", gem: "diamond" },
  "Initial Bar Pendant": { kind: "pendant-bar", metal: "rose" },
  "Evil Eye Diamond Pendant": { kind: "pendant-evil-eye", metal: "gold" },
  "Bridal Polki Rani Haar": { kind: "necklace-polki", metal: "gold", gem: "polki", accent: "emerald" },
  "Twisted Rope Chain": { kind: "necklace-chain", metal: "gold" },
  "Platinum Men's Band": { kind: "ring-band", metal: "platinum" },
  "Sterling Silver Anklet Charm Pendant": { kind: "pendant-charm", metal: "silver", gem: "ruby" },
  "Cocktail Emerald Ring": { kind: "ring-cocktail", metal: "gold", gem: "emerald" },
  "Hoop Huggies": { kind: "earring-hoop", metal: "gold" },
  "Vintage Filigree Bangle": { kind: "bangle-filigree", metal: "gold" },
};
let artSeed = 0;
function art(file: string, spec: ArtSpec, opts: Parameters<typeof renderSvg>[1] = {}) {
  writeSvg(path.join(PUBLIC, file), renderSvg(spec, { seed: ++artSeed, zoom: 1.12, ...opts }));
  return `/${file}`;
}

/** Category tiles and the homepage hero. */
function siteArt() {
  rmSync(path.join(PUBLIC, "images"), { recursive: true, force: true });
  const cats: Record<string, ArtSpec> = {
    rings: ART["Solitaire Halo Ring"],
    necklaces: ART["Lakshmi Temple Necklace"],
    earrings: ART["Peacock Jhumka"],
    bangles: ART["Classic Gold Bangle Pair"],
    pendants: ART["Evil Eye Diamond Pendant"],
  };
  for (const [slugName, spec] of Object.entries(cats)) art(`images/categories/${slugName}.svg`, spec, { zoom: 1.3 });
  art("images/hero/necklace.svg", ART["Bridal Polki Rani Haar"], { zoom: 1.2 });
  art("images/hero/ring.svg", ART["Cocktail Emerald Ring"], { zoom: 1.35 });
  art("images/hero/earrings.svg", ART["Peacock Jhumka"], { zoom: 1.2 });
}
export const DEMO_PASSWORD = "Demo@1234"; // local demo accounts only

const counters = new Map<string, number>();
async function next(key: string, prefix: string, pad: number) {
  const v = (counters.get(key) ?? 0) + 1;
  counters.set(key, v);
  return `${prefix}${String(v).padStart(pad, "0")}`;
}
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const daysAgo = (d: number) => new Date(Date.now() - d * 86400_000);

async function wipe() {
  await db.$transaction([
    // ERP modules (children first)
    db.stockAuditScan.deleteMany(),
    db.stockAudit.deleteMany(),
    db.reorderLevel.deleteMany(),
    db.campaign.deleteMany(),
    db.reminder.deleteMany(),
    db.lead.deleteMany(),
    db.approvalRequest.deleteMany(),
    db.approvalRule.deleteMany(),
    db.refund.deleteMany(),
    db.exchange.deleteMany(),
    db.repair.deleteMany(),
    db.jobReceipt.deleteMany(),
    db.jobMaterial.deleteMany(),
    db.inwardItem.deleteMany(),
    db.inward.deleteMany(),
    db.jobCard.deleteMany(),
    db.salesOrderItem.deleteMany(),
    db.goodsReceiptItem.deleteMany(),
    db.goodsReceipt.deleteMany(),
    db.purchaseOrderItem.deleteMany(),
    db.purchaseOrder.deleteMany(),
    db.purchaseRequestItem.deleteMany(),
    db.purchaseRequest.deleteMany(),
    db.rawMaterialMovement.deleteMany(),
    db.rawMaterialStock.deleteMany(),
    db.ledgerEntry.deleteMany(),
    db.voucherSettlement.deleteMany(),
    db.voucherItem.deleteMany(),
    db.voucher.updateMany({ data: { refVoucherId: null } }),
    db.voucher.deleteMany(),
    db.salesOrder.deleteMany(),
    db.rawMaterial.deleteMany(),
    db.dayClose.deleteMany(),
    db.account.deleteMany(),
    db.accountGroup.updateMany({ data: { parentId: null } }),
    db.accountGroup.deleteMany(),
    db.voucherSeries.deleteMany(),
    db.stoneRate.deleteMany(),
    db.companySetting.deleteMany(),
    db.designStone.deleteMany(),
    // storefront / core
    db.orderEvent.deleteMany(),
    db.payment.deleteMany(),
    db.orderItem.deleteMany(),
    db.order.deleteMany(),
    db.customer.deleteMany(),
    db.stockMovement.deleteMany(),
    db.inventoryItem.deleteMany(),
    db.stoneDetail.deleteMany(),
    db.productVariant.deleteMany(),
    db.productImage.deleteMany(),
    db.product.deleteMany(),
    db.designComment.deleteMany(),
    db.designRevision.deleteMany(),
    db.design.deleteMany(),
    db.metalRate.deleteMany(),
    db.collection.deleteMany(),
    db.category.deleteMany(),
    db.auditLog.deleteMany(),
    db.loginHistory.deleteMany(),
    db.user.deleteMany(),
    db.rolePermission.deleteMany(),
    db.permission.deleteMany(),
    db.role.deleteMany(),
    db.location.deleteMany(),
    db.counter.deleteMany(),
  ]);
}

async function main() {
  await wipe();
  siteArt();

  // ── Permissions & roles ──
  const perms = await Promise.all(
    PERMISSIONS.map((p) =>
      db.permission.create({ data: { key: p.key, label: p.label, module: p.key.split(".")[0], action: p.key.split(".")[1] } }),
    ),
  );
  const all = perms.map((p) => p.key);
  const roleDefs: [string, string, string[]][] = [
    ["Administrator", "Full access to every module", all],
    ["Design Manager", "Reviews and approves CAD designs", ["dashboard.view", "designs.view", "designs.create", "designs.approve", "products.view"]],
    ["Designer", "Creates designs and uploads CAD revisions", ["designs.view", "designs.create", "products.view"]],
    ["Merchandiser", "Owns the product master, SKUs and pricing", ["dashboard.view", "designs.view", "products.view", "products.create", "pricing.manage", "inventory.view"]],
    ["Warehouse Manager", "Receives, tags, transfers and audits stock", ["dashboard.view", "products.view", "inventory.view", "inventory.receive", "inventory.transfer", "inventory.adjust", "locations.manage", "rawmaterial.manage", "inward.manage", "vouchers.create", "reports.view"]],
    ["Store Staff", "Sells, takes orders, repairs and exchanges at their store", ["products.view", "inventory.view", "inventory.sell", "inventory.transfer", "vouchers.create", "accounts.view", "salesorders.manage", "repairs.manage", "exchange.manage", "refunds.request", "consignment.manage", "crm.manage"]],
    ["E-commerce Manager", "Processes online orders", ["dashboard.view", "products.view", "inventory.view", "orders.view", "orders.manage", "salesorders.manage", "refunds.request"]],
    ["Store Manager", "Runs a store: billing, day close, discounts & refund approval", ["dashboard.view", "products.view", "inventory.view", "inventory.sell", "inventory.transfer", "inventory.adjust", "vouchers.create", "vouchers.cancel", "accounts.view", "salesorders.manage", "repairs.manage", "exchange.manage", "refunds.request", "refunds.approve", "consignment.manage", "store.dayclose", "crm.manage", "reports.view", "approvals.decide"]],
    ["Accountant", "Vouchers, ledgers, GST, bank reconciliation", ["dashboard.view", "accounts.view", "accounts.manage", "vouchers.create", "vouchers.cancel", "finance.reports", "reports.view", "refunds.approve", "inventory.view", "store.dayclose"]],
    ["Purchase Manager", "Purchase requests, POs, GRN, supplier bills", ["dashboard.view", "procurement.manage", "procurement.approve", "rawmaterial.manage", "inventory.view", "vouchers.create", "accounts.view", "reports.view", "approvals.decide"]],
    ["Production Manager", "Planning, job cards, karigar issue / receipt", ["dashboard.view", "production.manage", "rawmaterial.manage", "inventory.view", "designs.view", "products.view", "vouchers.create", "accounts.view", "reports.view", "salesorders.manage"]],
    ["QC & Inward", "HO inward: QC, hallmarking, certification, tagging", ["inward.manage", "inventory.view", "inventory.receive", "products.view"]],
    ["CRM Executive", "Leads, follow-ups, campaigns", ["crm.manage", "accounts.view", "salesorders.manage", "reports.view"]],
  ];
  const roles: Record<string, string> = {};
  for (const [name, description, keys] of roleDefs) {
    const r = await db.role.create({
      data: {
        name,
        description,
        isSystem: true,
        permissions: { create: perms.filter((p) => keys.includes(p.key)).map((p) => ({ permissionId: p.id })) },
      },
    });
    roles[name] = r.id;
  }

  // ── Locations ──
  const loc = {
    ho: await db.location.create({ data: { code: "HO", name: "Head Office, Mumbai", type: "HEAD_OFFICE", address: "Zaveri Bazaar, Mumbai" } }),
    wh: await db.location.create({ data: { code: "WH-MUM", name: "Central Warehouse", type: "WAREHOUSE", address: "Andheri East, Mumbai" } }),
    bandra: await db.location.create({ data: { code: "ST-BAN", name: "Bandra Store", type: "STORE", address: "Linking Road, Bandra West" } }),
    pune: await db.location.create({ data: { code: "ST-PUN", name: "Pune Store", type: "STORE", address: "FC Road, Pune" } }),
  };

  // ── Users ──
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const mkUser = (name: string, email: string, role: string, locationId?: string) =>
    db.user.create({ data: { name, email, passwordHash: hash, roleId: roles[role], locationId } });
  const admin = await mkUser("Asha Mehta", "admin@aurum.test", "Administrator");
  const designMgr = await mkUser("Rohan Kapoor", "design.manager@aurum.test", "Design Manager");
  const designer = await mkUser("Meera Iyer", "designer@aurum.test", "Designer");
  await mkUser("Vikram Shah", "merch@aurum.test", "Merchandiser");
  const whMgr = await mkUser("Imran Sheikh", "warehouse@aurum.test", "Warehouse Manager", loc.wh.id);
  const storeStaff = await mkUser("Neha Joshi", "store.bandra@aurum.test", "Store Staff", loc.bandra.id);
  await mkUser("Karan Desai", "ecom@aurum.test", "E-commerce Manager");
  const storeMgr = await mkUser("Farah Khan", "store.manager@aurum.test", "Store Manager", loc.bandra.id);
  const accountant = await mkUser("Suresh Iyer", "accounts@aurum.test", "Accountant", loc.ho.id);
  const purchaseMgr = await mkUser("Deepak Jain", "purchase@aurum.test", "Purchase Manager", loc.ho.id);
  const productionMgr = await mkUser("Prakash Soni", "production@aurum.test", "Production Manager", loc.wh.id);
  await mkUser("Lata Pillai", "qc@aurum.test", "QC & Inward", loc.wh.id);
  await mkUser("Tanvi Bhat", "crm@aurum.test", "CRM Executive", loc.ho.id);

  // ── Catalogue ──
  const cats: Record<string, string> = {};
  for (const name of ["Rings", "Necklaces", "Earrings", "Bangles", "Pendants"]) {
    cats[slug(name)] = (await db.category.create({ data: { name, slug: slug(name) } })).id;
  }
  const cols: Record<string, string> = {};
  for (const [name, description] of [
    ["Heritage", "Temple-inspired 22K gold, hand-finished by our karigars."],
    ["Everyday Diamonds", "Light, wearable diamond pieces for work and weekends."],
    ["Bridal", "Statement pieces for the wedding trousseau."],
  ]) {
    cols[slug(name)] = (await db.collection.create({ data: { name, slug: slug(name), description } })).id;
  }

  for (const [metalType, purity, rate] of [
    ["GOLD", "24K", 7800],
    ["GOLD", "22K", 7150],
    ["GOLD", "18K", 5850],
    ["GOLD", "14K", 4550],
    ["SILVER", "925", 95],
    ["PLATINUM", "950", 3300],
  ] as [MetalType, string, number][]) {
    await db.metalRate.create({ data: { metalType, purity, ratePerGram: rate * 0.98, effectiveFrom: daysAgo(7) } });
    await db.metalRate.create({ data: { metalType, purity, ratePerGram: rate, effectiveFrom: daysAgo(0) } });
  }

  // ── Designs (approval workflow examples) ──
  type DesignSeed = { name: string; cat: string; col?: string; status: "DRAFT" | "SUBMITTED" | "REVISION_REQUESTED" | "APPROVED" | "REJECTED"; desc: string };
  const designSeeds: DesignSeed[] = [
    { name: "Lakshmi Temple Necklace", cat: "necklaces", col: "heritage", status: "APPROVED", desc: "Temple motif with Lakshmi coins and ruby drops." },
    { name: "Solitaire Halo Ring", cat: "rings", col: "everyday-diamonds", status: "APPROVED", desc: "Round solitaire with a micro-pavé halo." },
    { name: "Peacock Jhumka", cat: "earrings", col: "heritage", status: "APPROVED", desc: "Peacock jhumkas with emerald accents." },
    { name: "Infinity Diamond Bangle", cat: "bangles", col: "everyday-diamonds", status: "SUBMITTED", desc: "Slim bangle with an infinity knot." },
    { name: "Mughal Polki Choker", cat: "necklaces", col: "bridal", status: "REVISION_REQUESTED", desc: "Polki choker with pearl hangings." },
    { name: "Minimal Bar Pendant", cat: "pendants", status: "DRAFT", desc: "Brushed-gold bar pendant for engraving." },
    { name: "Geometric Cuff", cat: "bangles", status: "REJECTED", desc: "Angular open cuff." },
  ];
  const designs: Record<string, string> = {};
  for (const d of designSeeds) {
    const designCode = await next("design", "DSN-", 5);
    const spec = ART[d.name];
    const blueprint = art(`images/designs/${designCode}-v1-cad.svg`, spec, { mode: "blueprint", label: `${designCode} · ${d.name.toUpperCase().slice(0, 18)}`, zoom: 1 });
    const render = art(`images/designs/${designCode}-v2-render.svg`, spec);
    const design = await db.design.create({
      data: {
        designCode,
        name: d.name,
        description: d.desc,
        status: d.status,
        categoryId: cats[d.cat],
        collectionId: d.col ? cols[d.col] : undefined,
        designerId: designer.id,
        approvedAt: d.status === "APPROVED" ? daysAgo(20) : undefined,
        createdAt: daysAgo(45),
        revisions: {
          create: [
            { version: 1, notes: "Initial concept sketch and CAD", cadFileName: `${slug(d.name)}-v1.3dm`, imageUrl: blueprint, createdById: designer.id, createdAt: daysAgo(45) },
            ...(d.status !== "DRAFT"
              ? [{ version: 2, notes: "Adjusted proportions after review; added 3D render", cadFileName: `${slug(d.name)}-v2.3dm`, imageUrl: blueprint, renderUrl: render, createdById: designer.id, isFinal: d.status === "APPROVED", createdAt: daysAgo(30) }]
              : []),
          ],
        },
      },
    });
    designs[d.name] = design.id;
    const comments: { userId: string; type: "SUBMISSION" | "APPROVAL" | "REVISION_REQUEST" | "REJECTION" | "COMMENT"; body: string }[] = [];
    if (d.status !== "DRAFT") comments.push({ userId: designer.id, type: "SUBMISSION", body: "Ready for review." });
    if (d.status === "APPROVED") comments.push({ userId: designMgr.id, type: "APPROVAL", body: "Approved for production. Good weight balance." });
    if (d.status === "REVISION_REQUESTED") comments.push({ userId: designMgr.id, type: "REVISION_REQUEST", body: "Reduce the choker height by 4 mm and lighten the back plate to bring weight under 45 g." });
    if (d.status === "REJECTED") comments.push({ userId: designMgr.id, type: "REJECTION", body: "Too similar to an existing competitor design." });
    for (const c of comments) await db.designComment.create({ data: { designId: design.id, ...c } });
  }

  // ── Products, SKUs, stones ──
  type V = { size?: string; gross: number; net: number; stones?: { type: StoneType; name: string; shape?: string; count: number; ct: number; clarity?: string; color?: string; rate: number }[] };
  type P = { name: string; cat: string; col?: string; design?: string; metal: MetalType; purity: string; mc: [MakingChargeType, number]; desc: string; variants: V[]; status?: "INACTIVE" | "DISCONTINUED" };
  const D = (ct: number, count = 1, clarity = "VS1", color = "F", shape = "Round", rate = 65000) =>
    ({ type: "DIAMOND" as const, name: "Diamond", shape, count, ct, clarity, color, rate });

  const products: P[] = [
    { name: "Lakshmi Temple Necklace", cat: "necklaces", col: "heritage", design: "Lakshmi Temple Necklace", metal: "GOLD", purity: "22K", mc: ["PERCENT", 14], desc: "Hand-finished temple necklace with Lakshmi coins and ruby drops. A Heritage signature.", variants: [{ gross: 48.5, net: 46.2, stones: [{ type: "GEMSTONE", name: "Ruby", shape: "Pear", count: 7, ct: 2.1, rate: 9000 }] }] },
    { name: "Solitaire Halo Ring", cat: "rings", col: "everyday-diamonds", design: "Solitaire Halo Ring", metal: "GOLD", purity: "18K", mc: ["PER_GRAM", 950], desc: "A 0.30 ct round solitaire encircled by a micro-pavé halo.", variants: [10, 12, 14].map((s, i) => ({ size: String(s), gross: 3.4 + i * 0.15, net: 3.1 + i * 0.15, stones: [D(0.3), D(0.18, 16, "VS2", "G", "Round", 48000)] })) },
    { name: "Peacock Jhumka", cat: "earrings", col: "heritage", design: "Peacock Jhumka", metal: "GOLD", purity: "22K", mc: ["PERCENT", 12], desc: "Peacock jhumkas with emerald accents and filigree domes.", variants: [{ gross: 14.2, net: 13.6, stones: [{ type: "GEMSTONE", name: "Emerald", shape: "Round", count: 4, ct: 0.6, rate: 12000 }] }] },
    { name: "Classic Gold Bangle Pair", cat: "bangles", col: "heritage", metal: "GOLD", purity: "22K", mc: ["PER_GRAM", 600], desc: "Plain polished 22K bangles, sold as a pair. Everyday heirloom.", variants: ["2.4", "2.6", "2.8"].map((s, i) => ({ size: s, gross: 24 + i * 1.2, net: 24 + i * 1.2 })) },
    { name: "Diamond Tennis Bracelet Bangle", cat: "bangles", col: "everyday-diamonds", metal: "GOLD", purity: "18K", mc: ["PER_GRAM", 1100], desc: "Flexible line of round brilliants set in 18K white gold.", variants: [{ size: "2.4", gross: 11.8, net: 10.6, stones: [D(2.0, 40, "VS2", "G", "Round", 55000)] }] },
    { name: "Everyday Diamond Studs", cat: "earrings", col: "everyday-diamonds", metal: "GOLD", purity: "18K", mc: ["FIXED", 4500], desc: "Four-prong studs with a pair of round brilliant diamonds.", variants: [{ gross: 1.6, net: 1.4, stones: [D(0.5, 2)] }] },
    { name: "Initial Bar Pendant", cat: "pendants", metal: "GOLD", purity: "14K", mc: ["FIXED", 2500], desc: "Brushed bar pendant, engraving-ready. Chain included.", variants: [{ gross: 2.8, net: 2.8 }] },
    { name: "Evil Eye Diamond Pendant", cat: "pendants", col: "everyday-diamonds", metal: "GOLD", purity: "18K", mc: ["FIXED", 3800], desc: "Blue enamel evil eye ringed with diamonds.", variants: [{ gross: 2.2, net: 1.9, stones: [D(0.12, 14, "SI1", "H", "Round", 42000)] }] },
    { name: "Bridal Polki Rani Haar", cat: "necklaces", col: "bridal", metal: "GOLD", purity: "22K", mc: ["PERCENT", 18], desc: "Long rani haar with uncut polki diamonds and pearl strands.", variants: [{ gross: 112, net: 98, stones: [{ type: "DIAMOND", name: "Polki", shape: "Uncut", count: 36, ct: 12, rate: 18000 }] }] },
    { name: "Twisted Rope Chain", cat: "necklaces", metal: "GOLD", purity: "22K", mc: ["PER_GRAM", 450], desc: "Machine-made rope chain with a lobster clasp.", variants: ["18in", "20in", "22in"].map((s, i) => ({ size: s, gross: 9 + i * 1.1, net: 9 + i * 1.1 })) },
    { name: "Platinum Men's Band", cat: "rings", metal: "PLATINUM", purity: "950", mc: ["PER_GRAM", 1400], desc: "Comfort-fit brushed platinum band.", variants: [18, 20, 22].map((s, i) => ({ size: String(s), gross: 7 + i * 0.4, net: 7 + i * 0.4 })) },
    { name: "Sterling Silver Anklet Charm Pendant", cat: "pendants", metal: "SILVER", purity: "925", mc: ["FIXED", 600], desc: "Playful charm pendant in hallmarked sterling silver.", variants: [{ gross: 4.5, net: 4.5 }] },
    { name: "Cocktail Emerald Ring", cat: "rings", col: "bridal", metal: "GOLD", purity: "18K", mc: ["PER_GRAM", 1000], desc: "Cushion emerald framed by diamonds.", variants: [12, 14].map((s, i) => ({ size: String(s), gross: 6.2 + i * 0.2, net: 5.4 + i * 0.2, stones: [{ type: "GEMSTONE" as const, name: "Emerald", shape: "Cushion", count: 1, ct: 2.2, rate: 30000 }, D(0.4, 22, "VS2", "G", "Round", 48000)] })) },
    { name: "Hoop Huggies", cat: "earrings", metal: "GOLD", purity: "18K", mc: ["FIXED", 3000], desc: "Small polished hoops for everyday wear.", variants: [{ gross: 3.2, net: 3.2 }] },
    { name: "Vintage Filigree Bangle", cat: "bangles", metal: "GOLD", purity: "22K", mc: ["PERCENT", 15], desc: "Discontinued filigree design.", variants: [{ size: "2.6", gross: 18, net: 18 }], status: "DISCONTINUED" },
  ];

  const allVariants: { id: string; gross: number; net: number }[] = [];
  for (const p of products) {
    const code = await next("product", "PRD-", 5);
    const created = await db.product.create({
      data: {
        code,
        name: p.name,
        slug: `${slug(p.name)}-${code.toLowerCase()}`,
        description: p.desc,
        categoryId: cats[p.cat],
        collectionId: p.col ? cols[p.col] : undefined,
        designId: p.design ? designs[p.design] : undefined,
        metalType: p.metal,
        purity: p.purity,
        makingChargeType: p.mc[0],
        makingChargeValue: p.mc[1],
        hallmarkRequired: p.metal !== "PLATINUM",
        status: p.status ?? "ACTIVE",
        createdAt: daysAgo(40 - allVariants.length),
        images: {
          create: [
            { url: art(`images/products/${code}-1.svg`, ART[p.name]), alt: p.name, sortOrder: 0 },
            { url: art(`images/products/${code}-2.svg`, ART[p.name], { zoom: 1.6 }), alt: `${p.name} close-up`, sortOrder: 1 },
            { url: art(`images/products/${code}-3.svg`, ART[p.name], { zoom: 0.9 }), alt: `${p.name} on display`, sortOrder: 2 },
          ],
        },
      },
    });
    for (let i = 0; i < p.variants.length; i++) {
      const v = p.variants[i];
      const variant = await db.productVariant.create({
        data: {
          productId: created.id,
          sku: `${code}-${v.size ? v.size.toUpperCase().replace(/[^A-Z0-9.]+/g, "") : `V${i + 1}`}`,
          size: v.size,
          grossWeight: v.gross,
          netWeight: v.net,
          stones: { create: (v.stones ?? []).map((s) => ({ type: s.type, name: s.name, shape: s.shape, count: s.count, caratWeight: s.ct, clarity: s.clarity, color: s.color, ratePerCarat: s.rate })) },
        },
      });
      allVariants.push({ id: variant.id, gross: v.gross, net: v.net });
    }
  }

  // ── Inventory: tagged pieces across locations ──
  const placements = [loc.wh, loc.wh, loc.bandra, loc.pune];
  const items: { id: string; variantId: string; locationId: string }[] = [];
  for (const [vi, v] of allVariants.entries()) {
    const qty = vi % 5 === 4 ? 0 : 1 + (vi % 3); // some SKUs out of stock on purpose
    for (let i = 0; i < qty; i++) {
      const location = placements[(vi + i) % placements.length];
      const tagNumber = await next("tag", "TG", 7);
      const item = await db.inventoryItem.create({
        data: {
          tagNumber,
          variantId: v.id,
          locationId: location.id,
          grossWeight: v.gross,
          netWeight: v.net,
          huid: `H${tagNumber.slice(-5)}${String.fromCharCode(65 + (vi % 26))}`,
          costPrice: Math.round(v.net * 6500),
          receivedAt: daysAgo(30 - (vi % 20)),
          movements: { create: { type: "RECEIPT", toLocationId: location.id, statusAfter: "IN_STOCK", reference: `GRN-${1000 + vi}`, userId: whMgr.id, createdAt: daysAgo(30 - (vi % 20)) } },
        },
      });
      items.push({ id: item.id, variantId: v.id, locationId: location.id });
    }
  }

  // ── Customers & sample orders ──
  const priya = await db.customer.create({
    data: { name: "Priya Sharma", email: "priya@example.test", phone: "9820000001", passwordHash: hash, marketingConsent: true },
  });
  const rateNow = new Map((await db.metalRate.findMany({ orderBy: { effectiveFrom: "asc" } })).map((r) => [`${r.metalType}|${r.purity}`, Number(r.ratePerGram)]));
  async function priceOf(variantId: string) {
    const v = await db.productVariant.findUniqueOrThrow({ where: { id: variantId }, include: { product: true, stones: true } });
    const rate = rateNow.get(`${v.product.metalType}|${v.product.purity}`) ?? 0;
    const metalValue = Number(v.netWeight) * rate;
    const mc = Number(v.product.makingChargeValue);
    const makingCharge = v.product.makingChargeType === "PER_GRAM" ? Number(v.netWeight) * mc : v.product.makingChargeType === "PERCENT" ? (metalValue * mc) / 100 : mc;
    const stoneValue = v.stones.reduce((s, st) => s + Number(st.caratWeight) * Number(st.ratePerCarat), 0);
    const price = Math.round((metalValue + makingCharge + stoneValue) * 100) / 100;
    return { metalValue, makingCharge, stoneValue, price, tax: Math.round(price * 3) / 100 };
  }

  async function sell(item: (typeof items)[number], opts: { channel: "ONLINE" | "STORE"; status: "CONFIRMED" | "DELIVERED" | "SHIPPED"; when: number }) {
    const pr = await priceOf(item.variantId);
    const orderNumber = opts.channel === "ONLINE" ? await next("web_order", "WEB-", 6) : await next("store_order", "ST-", 6);
    const sold = opts.status !== "CONFIRMED";
    await db.inventoryItem.update({ where: { id: item.id }, data: { status: sold ? "SOLD" : "RESERVED" } });
    await db.stockMovement.create({
      data: { itemId: item.id, type: sold ? "SALE" : "RESERVE", fromLocationId: item.locationId, toLocationId: item.locationId, statusAfter: sold ? "SOLD" : "RESERVED", reference: orderNumber, userId: opts.channel === "STORE" ? storeStaff.id : null, createdAt: daysAgo(opts.when) },
    });
    const flow = ["PENDING_PAYMENT", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED"] as const;
    const events = opts.channel === "ONLINE" ? flow.slice(0, flow.indexOf(opts.status) + 1) : (["DELIVERED"] as const);
    await db.order.create({
      data: {
        orderNumber,
        channel: opts.channel,
        customerId: opts.channel === "ONLINE" ? priya.id : null,
        status: opts.status,
        paymentStatus: "PAID",
        fulfilmentLocationId: item.locationId,
        subtotal: pr.price,
        tax: pr.tax,
        total: pr.price + pr.tax,
        shippingName: opts.channel === "ONLINE" ? "Priya Sharma" : "Walk-in customer",
        shippingPhone: opts.channel === "ONLINE" ? "9820000001" : null,
        shippingAddress: opts.channel === "ONLINE" ? "12 Carter Road\nBandra West, Mumbai 400050" : null,
        trackingNumber: opts.status === "SHIPPED" || (opts.status === "DELIVERED" && opts.channel === "ONLINE") ? "BLUEDART-88231907" : null,
        createdAt: daysAgo(opts.when),
        items: { create: { variantId: item.variantId, inventoryItemId: item.id, metalValue: pr.metalValue, makingCharge: pr.makingCharge, stoneValue: pr.stoneValue, price: pr.price } },
        payments: { create: { amount: pr.price + pr.tax, method: opts.channel === "ONLINE" ? "MOCK" : "CARD", status: "PAID", gatewayRef: `PG-SEED-${orderNumber}`, createdAt: daysAgo(opts.when) } },
        events: { create: events.map((s, i) => ({ status: s, note: s === "PENDING_PAYMENT" ? "Order placed" : s === "CONFIRMED" ? "Payment received" : s === "SHIPPED" ? "Tracking BLUEDART-88231907" : undefined, createdAt: new Date(daysAgo(opts.when).getTime() + i * 3600_000) })) },
      },
    });
  }

  const byLoc = (id: string) => items.filter((i) => i.locationId === id);
  await sell(items[1], { channel: "ONLINE", status: "DELIVERED", when: 12 });
  await sell(byLoc(loc.wh.id)[3], { channel: "ONLINE", status: "CONFIRMED", when: 0 });
  await sell(byLoc(loc.bandra.id)[0], { channel: "STORE", status: "DELIVERED", when: 3 });
  await sell(byLoc(loc.pune.id)[0], { channel: "STORE", status: "DELIVERED", when: 0 });

  // An item in transit from the warehouse to Pune, and a damaged piece
  const transit = byLoc(loc.wh.id)[6];
  await db.inventoryItem.update({ where: { id: transit.id }, data: { status: "IN_TRANSIT" } });
  await db.stockMovement.create({ data: { itemId: transit.id, type: "TRANSFER_OUT", fromLocationId: loc.wh.id, toLocationId: loc.pune.id, statusAfter: "IN_TRANSIT", note: "Replenishment for Pune", userId: whMgr.id } });
  const damaged = byLoc(loc.bandra.id)[2];
  await db.inventoryItem.update({ where: { id: damaged.id }, data: { status: "DAMAGED" } });
  await db.stockMovement.create({ data: { itemId: damaged.id, type: "ADJUSTMENT", fromLocationId: loc.bandra.id, toLocationId: loc.bandra.id, statusAfter: "DAMAGED", note: "Clasp broken during display", userId: storeStaff.id } });

  // ── Persist counters so new numbers continue the sequences ──
  for (const [key, value] of counters) await db.counter.create({ data: { key, value } });

  // ── ERP: company, chart of accounts, parties, raw material, sample vouchers & workflows ──
  await seedErp(db, { loc, users: { admin, storeStaff, storeMgr, accountant, purchaseMgr, productionMgr, whMgr }, priyaCustomerId: priya.id, designs });

  await db.auditLog.create({ data: { userId: admin.id, action: "system.seed", entity: "System", details: { note: "Demo data loaded" } } });
  console.log(`Seeded ${products.length} products, ${allVariants.length} SKUs, ${items.length} tagged pieces.`);
  console.log(`Demo password for every account: ${DEMO_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
