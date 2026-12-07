import "server-only";
import { revalidatePath } from "next/cache";

/** What a mutation touched. Used to decide whether the storefront must refresh too. */
export type ErpTopic =
  | "vouchers" | "stock" | "accounts" | "products" | "designs" | "orders" | "sales" | "production"
  | "procurement" | "repairs" | "crm" | "settings" | "admin" | "rates";

const STOREFRONT: ErpTopic[] = ["stock", "products", "orders", "rates", "settings"];

/**
 * Refresh every screen that can show the changed data. ERP pages are rendered per request,
 * so invalidating the whole /erp tree is cheap and guarantees no list, detail page, picker
 * summary or dashboard KPI shows stale data after a save. Changes to stock, products,
 * online orders, rates or settings also refresh the storefront (prices and availability).
 */
export function revalidateErp(topics: ErpTopic[] = []) {
  revalidatePath("/erp", "layout");
  if (topics.some((t) => STOREFRONT.includes(t))) revalidatePath("/", "layout");
}
