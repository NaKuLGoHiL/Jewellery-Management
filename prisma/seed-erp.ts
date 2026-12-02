/* ERP demo data: chart of accounts, parties, raw material, series, policies and
 * sample transactions posted through the real voucher engine. All names, GSTINs
 * and phone numbers are fictional. */
import type { AccountKind, AccountNature, CustomerSegment, Location, PrismaClient, User, VoucherType } from "@prisma/client";
import { db as appDb } from "../src/lib/db";
import { lineForTag } from "../src/lib/tag-line";
import { adjustRaw, postVoucher } from "../src/lib/voucher-engine";
import { emptyLine, type ItemLine } from "../src/lib/voucher-calc";

type Ctx = {
  loc: { ho: Location; wh: Location; bandra: Location; pune: Location };
  users: Record<"admin" | "storeStaff" | "storeMgr" | "accountant" | "purchaseMgr" | "productionMgr" | "whMgr", User>;
  priyaCustomerId: string;
  designs: Record<string, string>;
};

const daysAgo = (d: number) => new Date(Date.now() - d * 86400_000);
const iso = (d: number) => daysAgo(d).toISOString();

export async function seedErp(db: PrismaClient, { loc, users, priyaCustomerId, designs }: Ctx) {
  const U = users;

  // ── Company (Maintain → Company Detail) ──
  await db.companySetting.create({
    data: {
      id: "default",
      name: "Aurum Jewellers",
      legalName: "Aurum Jewellers Private Limited",
      gstin: "27AAACA1234A1Z5",
      pan: "AAACA1234A",
      stateName: "Maharashtra",
      stateCode: "27",
      address: "14 Sheikh Memon Street, Zaveri Bazaar, Mumbai 400002",
      phone: "022 4000 1000",
      email: "accounts@aurum.test",
      fyStart: new Date("2026-04-01"),
      declaration: "We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct. Gold purity as per BIS hallmark.",
    },
  });

  // ── Voucher series (Utilities → Voucher Setup) ──
  const SERIES: [VoucherType, string, string][] = [
    ["SALE", "GST SALE", "SB-"],
    ["SALE_RETURN", "GST SALE RETURN", "SR-"],
    ["PURCHASE", "GST PURCHASE", "PB-"],
    ["PURCHASE_RETURN", "GST PURCHASE RETURN", "PR-"],
    ["QUOTATION", "ESTIMATE", "QT-"],
    ["ISSUE", "GENERAL", "IS-"],
    ["ISSUE", "GST BRANCH ISSUE", "MF26-27-"],
    ["ISSUE", "GST BRANCH TRANSFER LOCAL", "BT-"],
    ["ISSUE", "LABOUR INVOICE", "LI-"],
    ["RECEIVE", "GENERAL", "RV-"],
    ["RECEIPT", "GENERAL", "RC-"],
    ["PAYMENT", "GENERAL", "PY-"],
    ["CONTRA", "GENERAL", "CT-"],
    ["JOURNAL", "GENERAL", "JV-"],
    ["CREDIT_NOTE", "GENERAL", "CN-"],
    ["DEBIT_NOTE", "GENERAL", "DN-"],
    ["EXPENSE", "GENERAL", "EXP-"],
    ["STOCK_TRANSFER", "GENERAL", "TR-"],
    ["STOCK_JOURNAL", "GENERAL", "SJ-"],
  ];
  for (const [type, name, prefix] of SERIES) await db.voucherSeries.create({ data: { type, name, prefix } });

  // ── Account groups ──
  const G: Record<string, string> = {};
  const groups: [string, AccountNature, string?][] = [
    ["Capital Account", "LIABILITY"],
    ["Current Liabilities", "LIABILITY"],
    ["Sundry Creditors", "LIABILITY", "Current Liabilities"],
    ["Karigars", "LIABILITY", "Sundry Creditors"],
    ["Duties & Taxes", "LIABILITY", "Current Liabilities"],
    ["Customer Advances", "LIABILITY", "Current Liabilities"],
    ["Current Assets", "ASSET"],
    ["Cash-in-hand", "ASSET", "Current Assets"],
    ["Bank Accounts", "ASSET", "Current Assets"],
    ["Sundry Debtors", "ASSET", "Current Assets"],
    ["Stock-in-hand", "ASSET", "Current Assets"],
    ["GST Input Credit", "ASSET", "Current Assets"],
    ["Fixed Assets", "ASSET"],
    ["Sales Accounts", "INCOME"],
    ["Direct Incomes", "INCOME"],
    ["Indirect Incomes", "INCOME"],
    ["Purchase Accounts", "EXPENSE"],
    ["Direct Expenses", "EXPENSE"],
    ["Indirect Expenses", "EXPENSE"],
  ];
  for (const [name, nature, parent] of groups) G[name] = (await db.accountGroup.create({ data: { name, nature, isSystem: true, parentId: parent ? G[parent] : null } })).id;

  // ── Accounts ──
  type A = { name: string; group: string; kind?: AccountKind; code?: string; open?: number; fine?: number; segment?: CustomerSegment; extra?: Record<string, unknown> };
  const A: Record<string, string> = {};
  const mk = async (a: A) => {
    const r = await db.account.create({ data: { name: a.name, printName: a.name, code: a.code, groupId: G[a.group], kind: a.kind ?? "GENERAL", openingBalance: a.open ?? 0, openingFine: a.fine ?? 0, segment: a.segment, stateName: "Maharashtra", stateCode: "27", city: "Mumbai", ...(a.extra ?? {}) } });
    A[a.code ?? a.name] = r.id;
    return r.id;
  };
  const sysAccounts: A[] = [
    { code: "CASH", name: "Cash", group: "Cash-in-hand", kind: "CASH", open: 250000 },
    { code: "BANK", name: "HDFC Bank – Current A/c", group: "Bank Accounts", kind: "BANK", open: 1800000, extra: { bankName: "HDFC Bank", bankAccountNo: "50200012345678", ifsc: "HDFC0000060" } },
    { name: "ICICI Bank – OD A/c", group: "Bank Accounts", kind: "BANK", open: -350000, extra: { bankName: "ICICI Bank", bankAccountNo: "000405012345", ifsc: "ICIC0000004" } },
    { code: "CARD", name: "Card Settlement (POS)", group: "Bank Accounts", kind: "BANK" },
    { code: "UPI", name: "UPI Collections", group: "Bank Accounts", kind: "BANK" },
    { code: "SALES", name: "Sales – Jewellery", group: "Sales Accounts", kind: "INCOME" },
    { code: "SALES_RETURN", name: "Sales Returns", group: "Sales Accounts", kind: "INCOME" },
    { code: "PURCHASE", name: "Purchase – Bullion & Jewellery", group: "Purchase Accounts", kind: "EXPENSE" },
    { code: "PURCHASE_RETURN", name: "Purchase Returns", group: "Purchase Accounts", kind: "EXPENSE" },
    { code: "CGST_OUT", name: "Output CGST", group: "Duties & Taxes", kind: "TAX" },
    { code: "SGST_OUT", name: "Output SGST", group: "Duties & Taxes", kind: "TAX" },
    { code: "IGST_OUT", name: "Output IGST", group: "Duties & Taxes", kind: "TAX" },
    { code: "TCS", name: "TCS Payable", group: "Duties & Taxes", kind: "TAX" },
    { code: "CGST_IN", name: "Input CGST", group: "GST Input Credit", kind: "TAX" },
    { code: "SGST_IN", name: "Input SGST", group: "GST Input Credit", kind: "TAX" },
    { code: "IGST_IN", name: "Input IGST", group: "GST Input Credit", kind: "TAX" },
    { code: "ROUND_OFF", name: "Round Off", group: "Indirect Expenses", kind: "EXPENSE" },
    { code: "DISCOUNT", name: "Discount Allowed", group: "Indirect Expenses", kind: "EXPENSE" },
    { code: "LABOUR", name: "Labour / Making Charges", group: "Direct Expenses", kind: "EXPENSE" },
    { code: "REPAIR_INCOME", name: "Repair Income", group: "Direct Incomes", kind: "INCOME" },
    { code: "OLD_GOLD", name: "Old Gold & Exchange Stock", group: "Stock-in-hand" },
    { code: "METAL_STOCK", name: "Metal with Karigars (fine)", group: "Stock-in-hand" },
    { code: "CASH_CUSTOMER", name: "Cash Customer (Walk-in)", group: "Sundry Debtors", kind: "CUSTOMER", segment: "RETAIL" },
    { code: "ONLINE_SALES", name: "Online Sales – Storefront", group: "Sundry Debtors" },
    { name: "Rent", group: "Indirect Expenses", kind: "EXPENSE" },
    { name: "Salaries & Wages", group: "Indirect Expenses", kind: "EXPENSE" },
    { name: "Electricity", group: "Indirect Expenses", kind: "EXPENSE" },
    { name: "Hallmarking Charges", group: "Direct Expenses", kind: "EXPENSE" },
    { name: "Certification Charges", group: "Direct Expenses", kind: "EXPENSE" },
    { name: "Furniture & Fixtures", group: "Fixed Assets", open: 1200000 },
  ];
  for (const a of sysAccounts) await mk(a);

  const cust = (name: string, segment: CustomerSegment, extra: Record<string, unknown>, open = 0) => mk({ name, group: "Sundry Debtors", kind: "CUSTOMER", segment, open, extra });
  const thisMonth = (day: number, year: number) => new Date(year, new Date().getMonth(), day);
  const ananya = await cust("Ananya Rao", "HNI", { mobile: "9820011111", email: "ananya.rao@example.test", address: "Carmichael Road", dob: thisMonth(Math.min(28, new Date().getDate() + 5), 1984), anniversary: new Date(2010, 1, 14), occupation: "Business", pan: "ABCPR1234K" });
  const rahul = await cust("Rahul Verma", "RETAIL", { mobile: "9820022222", city: "Thane", dob: new Date(1990, 6, 3) });
  const kavita = await cust("Kavita Nair", "RETAIL", { mobile: "9820033333", city: "Pune", anniversary: thisMonth(Math.min(28, new Date().getDate() + 9), 2015) });
  const sanjay = await cust("Sanjay Gupta", "HNI", { mobile: "9820044444", email: "sanjay.g@example.test", address: "Worli Sea Face", tcsPct: 0 });
  const zenith = await cust("Zenith Corporate Gifts LLP", "CORPORATE", { mobile: "9820055555", gstin: "27AABFZ1234F1Z9", pan: "AABFZ1234F", creditDays: 30, creditLimit: 2500000 });
  const meenakshi = await cust("Meenakshi Jewellers (Dealer)", "DEALER", { mobile: "9825066666", city: "Ahmedabad", stateName: "Gujarat", stateCode: "24", gstin: "24AAFCM5678K1Z3", creditDays: 45 }, 150000);
  await cust("Priya Sharma", "RETAIL", { mobile: "9820000001", email: "priya@example.test", customerId: priyaCustomerId, address: "12 Carter Road, Bandra West" });

  const supp = (name: string, extra: Record<string, unknown>, open = 0) => mk({ name, group: "Sundry Creditors", kind: "SUPPLIER", open, extra });
  const bullion = await supp("Shree Bullion Traders", { gstin: "27AAKFS4321L1Z2", mobile: "9821077777", creditDays: 7 }, -420000);
  const diamonds = await supp("Navratna Diamonds LLP", { gstin: "24AAJFN8765Q1Z4", city: "Surat", stateName: "Gujarat", stateCode: "24", mobile: "9825088888" });
  const findings = await supp("Global Findings Co.", { gstin: "27AAGFG2468M1Z7", mobile: "9821099999" });
  const kar = (name: string, fine: number) => mk({ name, group: "Karigars", kind: "KARIGAR", fine, extra: { mobile: "98200" + String(Math.floor(Math.random() * 90000) + 10000) } });
  const ramesh = await kar("Ramesh Soni (Karigar)", 12.5);
  const bengal = await kar("Bengal Art Works (Karigar)", 0);
  await kar("Kolkata Filigree House (Karigar)", 4.2);

  // ── Raw material (M4) with opening stock ──
  const RM: Record<string, string> = {};
  const raws: [string, string, "METAL" | "DIAMOND" | "GEMSTONE" | "FINDING" | "PACKAGING", string, number, number, number, Record<string, unknown>?][] = [
    // code, name, type, unit, rate, reorder, opening qty @ warehouse
    ["AU995", "Gold bar 995", "METAL", "g", 7760, 500, 850, { metalType: "GOLD", purity: "995" }],
    ["AU22K", "Gold 22K alloy", "METAL", "g", 7150, 200, 320, { metalType: "GOLD", purity: "22K" }],
    ["AU18K", "Gold 18K alloy", "METAL", "g", 5850, 200, 140, { metalType: "GOLD", purity: "18K" }],
    ["AG999", "Silver 999", "METAL", "g", 95, 2000, 5200, { metalType: "SILVER", purity: "999" }],
    ["PT950", "Platinum 950", "METAL", "g", 3300, 50, 60, { metalType: "PLATINUM", purity: "950" }],
    ["DRD-EFVVS", "Round diamonds EF-VVS (0.01–0.03)", "DIAMOND", "ct", 52000, 20, 34.5, { shape: "Round", sizeRange: "0.01–0.03", quality: "EF-VVS" }],
    ["DRD-GHVS", "Round diamonds GH-VS (0.03–0.10)", "DIAMOND", "ct", 45000, 20, 12.2, { shape: "Round", sizeRange: "0.03–0.10", quality: "GH-VS" }],
    ["GRB-AA", "Ruby AA (pear)", "GEMSTONE", "ct", 9000, 10, 18, { shape: "Pear", quality: "AA" }],
    ["GEM-AA", "Emerald AA (round)", "GEMSTONE", "ct", 12000, 10, 6, { shape: "Round", quality: "AA" }],
    ["FN-SCREW", "Screw backs 18K (pair)", "FINDING", "pcs", 260, 100, 240],
    ["FN-LOBSTER", "Lobster clasp 22K", "FINDING", "pcs", 420, 50, 35],
    ["PK-RINGBOX", "Ring box – velvet", "PACKAGING", "pcs", 85, 200, 450],
  ];
  let rawOpeningValue = 0;
  for (const [code, name, type, unit, rate, reorderLevel, qty, extra] of raws) {
    const r = await db.rawMaterial.create({ data: { code, name, type, unit, rate, reorderLevel, ...(extra ?? {}) } });
    RM[code] = r.id;
    await appDb.$transaction((tx) => adjustRaw(tx, { rawMaterialId: r.id, locationId: loc.wh.id, qty, type: "OPENING", reference: "OPENING", rate, userId: U.whMgr.id, note: "Opening stock FY 2026-27" }));
    rawOpeningValue += qty * rate;
  }

  // ── Opening stock & capital (so the balance sheet balances) ──
  const tagCost = Number((await db.inventoryItem.aggregate({ where: { status: { not: "SOLD" } }, _sum: { costPrice: true } }))._sum.costPrice ?? 0);
  const openingStock = Math.round(tagCost + rawOpeningValue);
  await mk({ code: "OPENING_STOCK", name: "Opening Stock", group: "Stock-in-hand", open: openingStock });
  const opening = await db.account.aggregate({ _sum: { openingBalance: true } });
  await mk({ code: "CAPITAL", name: "Capital – Partners", group: "Capital Account", open: -Number(opening._sum.openingBalance ?? 0) });

  // supplier / karigar on existing tags (for Tag Stock supplier filter)
  const tags = await db.inventoryItem.findMany({ orderBy: { tagNumber: "asc" } });
  for (const [i, t] of tags.entries()) await db.inventoryItem.update({ where: { id: t.id }, data: { supplierId: [bullion, diamonds, ramesh, bengal][i % 4], karigarName: i % 4 >= 2 ? undefined : "In-house" } });

  // ── Dia / stone setup, approval matrix, re-order levels ──
  const stone: [("DIAMOND" | "GEMSTONE"), string, string, number, number, number, number][] = [
    ["DIAMOND", "Round", "EF-VVS", 0.001, 0.03, 45000, 60000],
    ["DIAMOND", "Round", "EF-VVS", 0.031, 0.1, 52000, 70000],
    ["DIAMOND", "Round", "EF-VVS", 0.101, 0.3, 70000, 95000],
    ["DIAMOND", "Round", "GH-VS", 0.001, 0.03, 32000, 45000],
    ["DIAMOND", "Round", "GH-VS", 0.031, 0.1, 38000, 52000],
    ["DIAMOND", "Uncut", "Polki", 0.1, 1, 12000, 18000],
    ["GEMSTONE", "Pear", "Ruby AA", 0, 1, 6000, 9000],
    ["GEMSTONE", "Round", "Emerald AA", 0, 1, 8000, 12000],
  ];
  for (const [stoneType, shape, quality, sizeFrom, sizeTo, costPerCarat, salePerCarat] of stone) await db.stoneRate.create({ data: { stoneType, shape, quality, sizeFrom, sizeTo, costPerCarat, salePerCarat } });
  const rules: [string, number, string, string][] = [
    ["PURCHASE_REQUEST", 0, "Purchase Manager", "Every purchase request"],
    ["PURCHASE_ORDER", 200000, "Purchase Manager", "PO ₹2L and above"],
    ["PURCHASE_ORDER", 1000000, "Administrator", "PO ₹10L and above"],
    ["REFUND", 0, "Store Manager", "All refunds"],
    ["REFUND", 100000, "Administrator", "Refunds ₹1L and above"],
    ["DISCOUNT", 5000, "Store Manager", "Bill discount ₹5,000+"],
    ["DISCOUNT", 50000, "Administrator", "Bill discount ₹50,000+"],
  ];
  for (const [kind, minAmount, approverRole, description] of rules) await db.approvalRule.create({ data: { kind, minAmount, approverRole, description } });
  const catIds = Object.fromEntries((await db.category.findMany()).map((c) => [c.slug, c.id]));
  for (const [cat, l, min] of [["rings", loc.bandra, 4], ["earrings", loc.bandra, 3], ["necklaces", loc.pune, 2], ["bangles", loc.pune, 3], ["pendants", loc.bandra, 2]] as const) await db.reorderLevel.create({ data: { categoryId: catIds[cat], locationId: l.id, minPieces: min } });

  // ── Design sheet details on approved designs (M1) ──
  await db.design.update({
    where: { id: designs["Solitaire Halo Ring"] },
    data: { stage: "APPROVED", source: "IN_HOUSE", vertical: "STOCK", subCategory: "Solitaire", purity: "18K", designLanguage: "Classic halo", settingTypes: ["Prong", "Micro pave", "Halo"], complexity: "Generic", plating: "RH plating", sizeSpec: "12", gender: "Women", approxGoldWt: 3.2, cadGoldWt: 3.1, approxDiaCts: 0.48, cadDiaCts: 0.48, cadIssueDate: daysAgo(44), rptTrialDate: daysAgo(38), cadFinishDate: daysAgo(34), sampleDate: daysAgo(25), designHead: "Rohan Kapoor", merchandiser: "Vikram Shah", cadHead: "Nitin Rao", cadDesigner: "Pooja Kulkarni", findingDetails: "Open gallery, comfort-fit shank", rptApprovalReq: true,
      stones: { create: [{ kind: "APPROX", stoneType: "Round Diamond", shape: "Round", mmSize: 4.3, pointer: 0.3, count: 1, carats: 0.3 }, { kind: "APPROX", stoneType: "Round Diamond", shape: "Round", mmSize: 1.3, pointer: 0.01125, count: 16, carats: 0.18 }, { kind: "CAD", stoneType: "Round Diamond", shape: "Round", mmSize: 4.3, pointer: 0.3, count: 1, carats: 0.3 }, { kind: "CAD", stoneType: "Round Diamond", shape: "Round", mmSize: 1.3, pointer: 0.01125, count: 16, carats: 0.18 }] } },
  });
  await db.design.update({ where: { id: designs["Infinity Diamond Bangle"] }, data: { stage: "RPT", vertical: "MTO", clientName: "Zenith Corporate Gifts LLP", projectName: "Diwali gifting 2026", purity: "18K", complexity: "Complex", settingTypes: ["Pave"], approxGoldWt: 11, approxDiaCts: 1.2, cadIssueDate: daysAgo(12), rptTrialDate: daysAgo(3), salesPerson: "Farah Khan", lockingMechanism: "Box clasp with figure-8 safety" } });

  // ── Sample transactions through the voucher engine ──
  const V = (input: Parameters<typeof postVoucher>[0], who: User = U.admin) => postVoucher(input, who.id);
  const tagAt = async (locationId: string, skip = 0) => (await db.inventoryItem.findMany({ where: { locationId, status: "IN_STOCK", owned: true }, orderBy: { tagNumber: "asc" }, skip, take: 1 }))[0];
  const line = async (tagNumber: string): Promise<ItemLine> => (await lineForTag(tagNumber))!.line;

  // Purchase punch-in: bullion (raw material) with GST input, part-paid by bank
  await V({ type: "PURCHASE", date: iso(9), locationId: loc.wh.id, accountId: bullion, billNo: "SBT/26-27/1187", billDate: iso(9), narration: "995 bar purchase", items: [{ ...emptyLine(), rawMaterialId: RM.AU995, description: "Gold bar 995", purity: "995", hsn: "7108", grossWeight: 200, netWeight: 200, touch: 99.5, metalRate: 7740 }], lines: [], settlements: [{ mode: "BANK", amount: 1000000, reference: "RTGS HDFCR52026" }] }, U.purchaseMgr);
  // Purchase punch-in: ready diamond studs from Surat (IGST), generates 2 tags
  const studs = await db.productVariant.findFirst({ where: { product: { name: "Everyday Diamond Studs" } } });
  if (studs) await V({ type: "PURCHASE", date: iso(6), locationId: loc.wh.id, accountId: diamonds, billNo: "NDL/2611", narration: "Ready studs", items: [{ ...emptyLine(), variantId: studs.id, description: "Everyday Diamond Studs", purity: "18K", hsn: "7113", pcs: 2, grossWeight: 3.2, netWeight: 2.8, touch: 75, metalRate: 5850, diamondCts: 1.0, diamondRate: 52000, labourRate: 900 }], lines: [], settlements: [] }, U.purchaseMgr);

  // Store sale (intra-state CGST/SGST), paid by card
  const b1b = await tagAt(loc.bandra.id);
  if (b1b) {
    const l = await line(b1b.tagNumber);
    const draft = await V({ type: "SALE", date: iso(2), locationId: loc.bandra.id, accountId: ananya, narration: "Anniversary purchase", items: [l], lines: [], settlements: [] }, U.storeStaff);
    await V({ type: "RECEIPT", date: iso(2), locationId: loc.bandra.id, cashAccountId: A.CARD, narration: `Card against ${draft.number}`, items: [], settlements: [], lines: [{ side: "Cr", accountId: ananya, amount: Number(draft.total) }] }, U.storeStaff);
  }
  // Walk-in cash sale at Pune today
  const p1 = await tagAt(loc.pune.id);
  if (p1) {
    const l = await line(p1.tagNumber);
    const v = await V({ type: "SALE", date: new Date().toISOString(), locationId: loc.pune.id, partyName: "Walk-in · Mr. Kulkarni", partyPhone: "9890012345", items: [l], lines: [], settlements: [] }, U.storeStaff);
    await V({ type: "RECEIPT", date: new Date().toISOString(), locationId: loc.pune.id, cashAccountId: A.CASH, narration: `Cash against ${v.number}`, items: [], settlements: [], lines: [{ side: "Cr", accountId: A.CASH_CUSTOMER, amount: Number(v.total) }] }, U.storeStaff);
  }
  // Inter-state dealer sale on credit (IGST), part receipt by bank
  const w1 = await tagAt(loc.wh.id);
  if (w1) {
    const v = await V({ type: "SALE", date: iso(5), locationId: loc.wh.id, accountId: meenakshi, dueDate: daysAgo(-40).toISOString(), narration: "Dealer supply", items: [await line(w1.tagNumber)], lines: [], settlements: [] }, U.accountant);
    await V({ type: "RECEIPT", date: iso(1), cashAccountId: A.BANK, narration: `Part payment against ${v.number}`, items: [], settlements: [], lines: [{ side: "Cr", accountId: meenakshi, amount: 100000 }] }, U.accountant);
  }
  // Payments & expenses
  await V({ type: "PAYMENT", date: iso(4), cashAccountId: A.BANK, chequeNo: "004512", chequeDate: iso(4), narration: "On account to bullion supplier", items: [], settlements: [], lines: [{ side: "Dr", accountId: bullion, amount: 400000 }] }, U.accountant);
  await V({ type: "EXPENSE", date: iso(3), cashAccountId: A.BANK, narration: "Showroom rent – Bandra", items: [], settlements: [], lines: [{ side: "Dr", accountId: A.Rent, amount: 185000 }] }, U.accountant);
  await V({ type: "EXPENSE", date: iso(2), cashAccountId: A.CASH, narration: "BIS hallmarking – 24 pcs", items: [], settlements: [], lines: [{ side: "Dr", accountId: A["Hallmarking Charges"], amount: 1080 }] }, U.accountant);
  await V({ type: "CONTRA", date: iso(1), cashAccountId: A.CASH, narration: "Cash deposited to HDFC", items: [], settlements: [], lines: [{ side: "Dr", accountId: A.BANK, amount: 150000 }] }, U.accountant);
  await V({ type: "RECEIPT", date: daysAgo(-10).toISOString(), cashAccountId: A.BANK, chequeNo: "778201", chequeDate: daysAgo(-10).toISOString(), pdc: true, narration: "PDC from corporate client", items: [], settlements: [], lines: [{ side: "Cr", accountId: zenith, amount: 250000 }] }, U.accountant).catch(() => null);

  // Quotation (estimate) for an HNI
  const b2 = await tagAt(loc.bandra.id);
  if (b2) await V({ type: "QUOTATION", date: iso(1), locationId: loc.bandra.id, accountId: sanjay, narration: "Estimate valid 7 days", items: [await line(b2.tagNumber)], lines: [], settlements: [] }, U.storeStaff);
  // Out on approval (memo) to the same HNI: 2 pieces
  const appr = [await tagAt(loc.bandra.id, 0), await tagAt(loc.bandra.id, 1)].filter(Boolean);
  if (appr.length) await V({ type: "ISSUE", purpose: "APPROVAL", date: iso(3), locationId: loc.bandra.id, accountId: sanjay, narration: "Home approval", items: await Promise.all(appr.map((t) => line(t!.tagNumber))), lines: [], settlements: [] }, U.storeMgr);
  // Consignment received from Surat (not owned)
  const halo = await db.productVariant.findFirst({ where: { product: { name: "Solitaire Halo Ring" } } });
  if (halo) await V({ type: "RECEIVE", purpose: "CONSIGNMENT", date: iso(8), locationId: loc.wh.id, accountId: diamonds, narration: "Consignment – 30 days", items: [{ ...emptyLine(), variantId: halo.id, description: "Solitaire Halo Ring (consignment)", purity: "18K", pcs: 2, grossWeight: 7, netWeight: 6.2, touch: 75, diamondCts: 0.96, metalRate: 5850, diamondRate: 60000 }], lines: [], settlements: [] }, U.whMgr);
  // Branch issue WH → Pune (GST BRANCH ISSUE series): in transit
  const w2 = await tagAt(loc.wh.id);
  if (w2) await V({ type: "ISSUE", purpose: "BRANCH", series: "GST BRANCH ISSUE", date: iso(0), locationId: loc.wh.id, toLocationId: loc.pune.id, narration: "Stock replenishment Pune", items: [await line(w2.tagNumber)], lines: [], settlements: [] }, U.whMgr);

  // ── Production: job card with metal issue and finished-goods receipt (→ HO inward) ──
  const bangle = await db.product.findFirst({ where: { name: "Classic Gold Bangle Pair" }, include: { variants: true } });
  if (bangle) {
    const job = await db.jobCard.create({ data: { jobNo: "JC00001", productId: bangle.id, karigarId: ramesh, locationId: loc.wh.id, quantity: 2, purity: "22K", touch: 91.6, targetNetWt: 24, allowedLossPct: 2, labourRate: 450, dueDate: daysAgo(-5), priority: "HIGH", instructions: "Plain polish, size 2.6", createdBy: U.productionMgr.name, createdAt: daysAgo(7) } });
    const issue = await V({ type: "ISSUE", purpose: "JOB_WORK", date: iso(7), locationId: loc.wh.id, accountId: ramesh, narration: "JC00001 material issue", items: [{ ...emptyLine(), rawMaterialId: RM.AU22K, description: "Gold 22K alloy", purity: "22K", grossWeight: 49.5, netWeight: 49.5, touch: 91.6 }], lines: [], settlements: [] }, U.productionMgr);
    await db.jobMaterial.create({ data: { jobCardId: job.id, rawMaterialId: RM.AU22K, direction: "ISSUE", quantity: 49.5, fineWeight: 45.342, voucherId: issue.id } });
    const rec = await V({ type: "RECEIVE", purpose: "JOB_WORK", date: iso(1), locationId: loc.wh.id, accountId: ramesh, narration: "JC00001: 2 pc finished goods received", items: [{ ...emptyLine(), description: "Classic Gold Bangle Pair (2 pc)", purity: "22K", pcs: 2, grossWeight: 48.6, netWeight: 48.6, touch: 91.6, labourRate: 450, labourOn: "WT" }], lines: [], settlements: [] }, U.productionMgr);
    await db.jobReceipt.create({ data: { jobCardId: job.id, pcs: 2, grossWeight: 48.6, netWeight: 48.6, fineWeight: 44.518, lossWeight: 0.824, labourAmount: 21870, voucherId: rec.id } });
    await db.jobCard.update({ where: { id: job.id }, data: { status: "RECEIVED" } });
    await db.inward.create({ data: { inwardNo: "IN00001", source: "JOB_WORK", jobCardId: job.id, supplierId: ramesh, locationId: loc.wh.id, createdBy: U.productionMgr.name, notes: "JC00001 receipt", items: { create: [0, 1].map(() => ({ variantId: bangle.variants[1]?.id ?? bangle.variants[0].id, grossWeight: 24.3, netWeight: 24.3 })) } } });
  }

  // ── Sales orders (M9): HNI bridal with advance, corporate with PO ──
  const polki = await db.product.findFirst({ where: { name: "Bridal Polki Rani Haar" } });
  const so1 = await db.salesOrder.create({ data: { orderNo: "HO00001", type: "HNI", accountId: ananya, locationId: loc.bandra.id, deliveryDate: daysAgo(-35), rateFixed: true, fixedRate: 7150, estimate: 1985000, createdBy: U.storeMgr.name, notes: "Daughter's wedding – February", items: { create: [{ description: "Bridal polki rani haar (custom length 24in)", productId: polki?.id, purity: "22K", size: "24in", pcs: 1, grossWeight: 118, netWeight: 104, diamondCts: 13, rate: 7150, labour: 1300, estValue: 1925000, remarks: "Emerald drops instead of pearls" }] } } });
  const adv = await V({ type: "RECEIPT", date: iso(6), locationId: loc.bandra.id, cashAccountId: A.BANK, salesOrderId: so1.id, narration: "Advance against HO00001", items: [], settlements: [], lines: [{ side: "Cr", accountId: ananya, amount: 500000 }] }, U.storeMgr);
  await db.salesOrder.update({ where: { id: so1.id }, data: { advance: 500000, status: "IN_PRODUCTION" } });
  if (polki) await db.jobCard.create({ data: { jobNo: "JC00002", salesOrderId: so1.id, productId: polki.id, karigarId: bengal, locationId: loc.wh.id, quantity: 1, purity: "22K", touch: 91.6, targetNetWt: 104, targetDiaCts: 13, labourRate: 1100, dueDate: daysAgo(-25), priority: "URGENT", instructions: "Emerald drops; 24in length", createdBy: U.productionMgr.name } });
  void adv;
  const bar = await db.product.findFirst({ where: { name: "Initial Bar Pendant" } });
  await db.salesOrder.create({ data: { orderNo: "CO00001", type: "CORPORATE", accountId: zenith, locationId: loc.bandra.id, deliveryDate: daysAgo(-20), poReference: "ZCG/PO/7781", estimate: 412000, createdBy: U.storeMgr.name, notes: "Engraved initials list attached to PO", items: { create: [{ description: "Initial bar pendant 14K with engraving", productId: bar?.id, purity: "14K", pcs: 20, grossWeight: 2.8, netWeight: 2.8, rate: 4550, labour: 2200, estValue: 400000 }] } } });
  await db.salesOrder.create({ data: { orderNo: "SO00001", type: "RETAIL", accountId: kavita, locationId: loc.pune.id, deliveryDate: daysAgo(-10), estimate: 98000, createdBy: U.storeStaff.name, items: { create: [{ description: "Gold bangle pair 2.6", purity: "22K", size: "2.6", pcs: 1, grossWeight: 25.2, netWeight: 25.2, rate: 7150, labour: 600, estValue: 95000 }] } } });
  for (const [key, value] of [["salesorder", 1], ["job", 2], ["inward", 1]] as const) await db.counter.upsert({ where: { key }, create: { key, value }, update: { value } });

  // ── Repairs (M11) ──
  await db.repair.create({ data: { repairNo: "RP00001", accountId: rahul, locationId: loc.bandra.id, itemName: "Gold chain", description: "Solder broken link, polish", purity: "22K", grossWeightIn: 18.42, estimate: 600, promisedDate: daysAgo(-3), status: "SENT_TO_KARIGAR", karigarName: "In-house workshop", createdBy: U.storeStaff.name, log: [{ at: iso(2), by: U.storeStaff.name, status: "RECEIVED", note: "Gross in 18.42 g" }, { at: iso(1), by: U.storeStaff.name, status: "SENT_TO_KARIGAR", note: "To In-house workshop" }] } });
  await db.repair.create({ data: { repairNo: "RP00002", accountId: kavita, locationId: loc.pune.id, itemName: "Diamond ring", description: "Resize 12 → 14, re-tip prongs", purity: "18K", grossWeightIn: 3.61, estimate: 1800, charge: 1800, grossWeightOut: 3.74, promisedDate: daysAgo(0), status: "READY", karigarName: "Ramesh Soni (Karigar)", createdBy: U.storeStaff.name, log: [{ at: iso(5), by: U.storeStaff.name, status: "RECEIVED", note: "Gross in 3.61 g" }, { at: iso(4), by: U.storeStaff.name, status: "SENT_TO_KARIGAR", note: "To Ramesh Soni" }, { at: iso(0), by: U.storeStaff.name, status: "READY", note: "Gross out 3.74 g (+0.13 g gold added)" }] } });
  await db.counter.upsert({ where: { key: "repair" }, create: { key: "repair", value: 2 }, update: { value: 2 } });

  // ── Lifetime exchange (M12): outside old gold valued and credited by journal ──
  const exV = await V({ type: "JOURNAL", date: iso(2), locationId: loc.bandra.id, narration: "EX00001 outside gold: 9.16 g fine", items: [], settlements: [], lines: [{ side: "Dr", accountId: A.OLD_GOLD, amount: 71154 }, { side: "Cr", accountId: rahul, amount: 71154 }] }, U.storeMgr);
  await db.exchange.create({ data: { exchangeNo: "EX00001", kind: "OUTSIDE_GOLD", accountId: rahul, locationId: loc.bandra.id, description: "Old 22K bangle (tested 91.6%)", purity: "22K", grossWeight: 10.2, netWeight: 10, touch: 91.6, fineWeight: 9.16, metalRate: 7800, metalValue: 71524, metalPct: 99.5, diamondPct: 0, finalValue: 71154, voucherId: exV.id, createdBy: U.storeMgr.name } });
  await db.counter.upsert({ where: { key: "exchange" }, create: { key: "exchange", value: 1 }, update: { value: 1 } });

  // ── Refund request (M13) waiting for Store Manager ──
  const web = await db.order.findFirst({ where: { channel: "ONLINE", status: "DELIVERED" } });
  if (web) {
    const rf = await db.refund.create({ data: { refundNo: "RF00001", sourceRef: web.orderNumber, amount: 5000, reason: "Price drop within 7 days – goodwill", mode: "BANK", requestedBy: U.storeStaff.name, accountId: (await db.account.findFirst({ where: { customerId: priyaCustomerId } }))?.id } });
    await db.approvalRequest.create({ data: { kind: "REFUND", entity: "Refund", entityId: rf.id, amount: 5000, summary: `RF00001: ₹5000 against ${web.orderNumber} — price drop goodwill`, approverRole: "Store Manager", requestedBy: U.storeStaff.name } });
    await db.counter.upsert({ where: { key: "refund" }, create: { key: "refund", value: 1 }, update: { value: 1 } });
  }

  // ── Procurement (M5): PR pending approval, PO approved & sent ──
  const pr = await db.purchaseRequest.create({ data: { prNo: "PR00001", locationId: loc.wh.id, requestedBy: U.productionMgr.name, reason: "Polki order HO00001 + stock replenishment", neededBy: daysAgo(-7), items: { create: [{ rawMaterialId: RM["DRD-GHVS"], description: "Round diamonds GH-VS (0.03–0.10)", quantity: 15, unit: "ct" }, { rawMaterialId: RM["FN-LOBSTER"], description: "Lobster clasp 22K", quantity: 100, unit: "pcs" }] } } });
  await db.approvalRequest.create({ data: { kind: "PURCHASE_REQUEST", entity: "PurchaseRequest", entityId: pr.id, amount: 717000, summary: `PR00001: 2 line(s) requested by ${U.productionMgr.name}`, approverRole: "Purchase Manager", requestedBy: U.productionMgr.name } });
  await db.purchaseOrder.create({ data: { poNo: "PO00001", supplierId: findings, locationId: loc.wh.id, status: "SENT", expectedDate: daysAgo(-2), terms: "Net 15 days, delivered Andheri", total: 62000, createdBy: U.purchaseMgr.name, items: { create: [{ rawMaterialId: RM["FN-SCREW"], description: "Screw backs 18K (pair)", quantity: 200, unit: "pcs", rate: 260, amount: 52000 }, { rawMaterialId: RM["PK-RINGBOX"], description: "Ring box – velvet", quantity: 100, unit: "pcs", rate: 100, amount: 10000 }] } } });
  for (const [key, value] of [["pr", 1], ["po", 1]] as const) await db.counter.upsert({ where: { key }, create: { key, value }, update: { value } });

  // ── CRM (M16) ──
  await db.lead.createMany({ data: [
    { name: "Nikhil & Shreya", phone: "9819012345", source: "INSTAGRAM", interest: "Engagement solitaire 1 ct", budget: 450000, status: "QUALIFIED", assignedTo: "Farah Khan", nextFollowUp: daysAgo(-1) },
    { name: "Dr. Malhotra", phone: "9819023456", source: "REFERRAL", interest: "Diamond tennis bracelet", budget: 300000, status: "CONTACTED", assignedTo: "Neha Joshi", nextFollowUp: daysAgo(1) },
    { name: "Wedding planner – Sapphire Events", email: "hello@sapphire-events.test", source: "EXHIBITION", interest: "Bridal sets for 3 clients", budget: 4500000, status: "NEW", nextFollowUp: daysAgo(-3) },
  ] });
  await db.reminder.createMany({ data: [
    { title: "Call Ananya Rao – polki design sign-off", kind: "CALL", dueAt: daysAgo(-1), accountId: ananya, userId: U.storeMgr.id },
    { title: "Collect balance from Meenakshi Jewellers", kind: "PAYMENT", dueAt: daysAgo(-2), accountId: meenakshi, userId: U.accountant.id },
    { title: "Kavita Nair – repair ready for pickup", kind: "CALL", dueAt: daysAgo(0), accountId: kavita, userId: U.storeStaff.id },
  ] });
  await db.campaign.create({ data: { name: "Anniversary month – 10% off making", channel: "WHATSAPP", segment: "ANNIVERSARY_MONTH", message: "Dear {name}, happy anniversary from Aurum! Enjoy 10% off making charges this month.", audienceCount: 1, createdBy: U.admin.name } });
}
