// Voucher line maths shared by the editor (client) and the posting engine
// (server). The server always recomputes; client numbers are only a preview.

export type LabourOn = "WT" | "PC" | "PCT" | "FIX";

export type ItemLine = {
  itemId?: string | null; // tag
  tagNumber?: string | null;
  variantId?: string | null; // SKU (purchase / consignment-in: generate tags)
  rawMaterialId?: string | null; // metal, diamonds, findings…
  description: string;
  hsn?: string | null;
  purity?: string | null;
  pcs: number;
  grossWeight: number;
  lessWeight: number;
  netWeight: number;
  touch: number;
  wastage: number;
  diamondCts: number;
  stoneCts: number;
  metalRate: number;
  labourRate: number;
  labourOn: LabourOn;
  diamondRate: number;
  stoneValue: number;
  otherCharges: number;
  discount: number;
  size?: string | null;
  remarks?: string | null;
  direction?: "IN" | "OUT"; // stock journal
};

export type FinanceLine = { side: "Dr" | "Cr"; accountId: string; amount: number; narration?: string };
export type Settlement = { mode: string; accountId?: string; amount: number; reference?: string };

export type VoucherInput = {
  type: string;
  purpose?: string;
  series?: string;
  date: string;
  locationId?: string | null;
  toLocationId?: string | null;
  accountId?: string | null;
  partyName?: string | null;
  partyPhone?: string | null;
  narration?: string | null;
  billNo?: string | null;
  billDate?: string | null;
  chequeNo?: string | null;
  chequeDate?: string | null;
  pdc?: boolean;
  rateFixed?: boolean;
  dueDate?: string | null;
  refVoucherId?: string | null;
  salesOrderId?: string | null;
  cashAccountId?: string | null; // receipt / payment / contra / expense balancing account
  discount?: number;
  items: ItemLine[];
  lines: FinanceLine[];
  settlements: Settlement[];
};

const r2 = (v: number) => Math.round(v * 100) / 100;
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const z = (v: unknown) => Number(v ?? 0) || 0;

export function emptyLine(): ItemLine {
  return {
    description: "",
    pcs: 1,
    grossWeight: 0,
    lessWeight: 0,
    netWeight: 0,
    touch: 0,
    wastage: 0,
    diamondCts: 0,
    stoneCts: 0,
    metalRate: 0,
    labourRate: 0,
    labourOn: "WT",
    diamondRate: 0,
    stoneValue: 0,
    otherCharges: 0,
    discount: 0,
  };
}

export function calcLine(l: ItemLine) {
  const net = z(l.netWeight) || r3(z(l.grossWeight) - z(l.lessWeight));
  const metalValue = r2(net * z(l.metalRate));
  const lr = z(l.labourRate);
  const labourAmount = r2(
    l.labourOn === "PC" ? lr * z(l.pcs) : l.labourOn === "PCT" ? (metalValue * lr) / 100 : l.labourOn === "FIX" ? lr : net * lr,
  );
  const diamondValue = r2(z(l.diamondCts) * z(l.diamondRate));
  const amount = r2(metalValue + labourAmount + diamondValue + z(l.stoneValue) + z(l.otherCharges) - z(l.discount));
  const fineWeight = r3((net * (z(l.touch) + z(l.wastage))) / 100);
  return { netWeight: net, metalValue, labourAmount, diamondValue, amount, fineWeight };
}

export function voucherTotals(items: ItemLine[], discount = 0, gstPct = 3, interState = false, tcsPct = 0) {
  const subtotal = r2(items.reduce((s, l) => s + calcLine(l).amount, 0));
  const taxable = r2(subtotal - z(discount));
  const tax = r2((taxable * gstPct) / 100);
  const cgst = interState ? 0 : r2(tax / 2);
  const sgst = interState ? 0 : r2(tax - cgst);
  const igst = interState ? tax : 0;
  const tcs = r2(((taxable + tax) * tcsPct) / 100);
  const gross = r2(taxable + tax + tcs);
  const total = Math.round(gross);
  return { subtotal, taxable, cgst, sgst, igst, tcs, roundOff: r2(total - gross), total };
}

/** Which form fields a voucher type uses. */
export const STOCK_TYPES = ["SALE", "SALE_RETURN", "PURCHASE", "PURCHASE_RETURN", "ISSUE", "RECEIVE", "QUOTATION", "STOCK_TRANSFER", "STOCK_JOURNAL"];
export const FINANCE_TYPES = ["RECEIPT", "PAYMENT", "CONTRA", "JOURNAL", "CREDIT_NOTE", "DEBIT_NOTE", "EXPENSE"];
export const TAXED_TYPES = ["SALE", "SALE_RETURN", "PURCHASE", "PURCHASE_RETURN", "QUOTATION"];
