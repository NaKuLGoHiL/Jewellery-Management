// Central permission catalogue (module + action). Seeded into the Permission
// table and checked on every protected page and server action.

export const PERMISSIONS = [
  { key: "dashboard.view", label: "View dashboard" },

  { key: "designs.view", label: "View designs" },
  { key: "designs.create", label: "Create & revise designs" },
  { key: "designs.approve", label: "Approve / reject designs" },

  { key: "products.view", label: "View products" },
  { key: "products.create", label: "Create & edit products / SKUs" },
  { key: "pricing.manage", label: "Update metal rates" },

  { key: "inventory.view", label: "View inventory" },
  { key: "inventory.receive", label: "Receive & tag stock" },
  { key: "inventory.transfer", label: "Transfer stock" },
  { key: "inventory.adjust", label: "Adjust stock (damaged / lost)" },
  { key: "inventory.sell", label: "Sell in store" },
  { key: "locations.manage", label: "Manage warehouses & stores" },

  { key: "orders.view", label: "View online orders" },
  { key: "orders.manage", label: "Process / ship / cancel orders" },

  { key: "accounts.view", label: "View accounts & ledgers" },
  { key: "accounts.manage", label: "Create & edit accounts / groups" },
  { key: "vouchers.create", label: "Enter vouchers (sale, purchase, receipt…)" },
  { key: "vouchers.cancel", label: "Cancel vouchers" },
  { key: "finance.reports", label: "Financial & GST reports" },

  { key: "procurement.manage", label: "Purchase requests, POs & GRN" },
  { key: "procurement.approve", label: "Approve purchase requests & POs" },
  { key: "rawmaterial.manage", label: "Manage raw material stock" },
  { key: "production.manage", label: "Production planning & job cards" },
  { key: "inward.manage", label: "HO inward: QC, hallmark, certify, tag" },

  { key: "salesorders.manage", label: "Sales orders" },
  { key: "repairs.manage", label: "Repairs" },
  { key: "exchange.manage", label: "Lifetime exchange & buyback" },
  { key: "refunds.request", label: "Raise refunds" },
  { key: "refunds.approve", label: "Approve & pay refunds" },
  { key: "consignment.manage", label: "Consignment sent & received" },
  { key: "store.dayclose", label: "Daily entry & day close" },

  { key: "crm.manage", label: "CRM: customers, leads, reminders, campaigns" },
  { key: "reports.view", label: "Stock & business reports" },
  { key: "approvals.decide", label: "Decide approval requests" },
  { key: "settings.manage", label: "Company settings, series & approval matrix" },

  { key: "users.manage", label: "Manage users" },
  { key: "roles.manage", label: "Manage roles & permissions" },
  { key: "audit.view", label: "View audit log & login history" },
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];

export function moduleOf(key: string) {
  return key.split(".")[0];
}
export function actionOf(key: string) {
  return key.split(".")[1];
}
