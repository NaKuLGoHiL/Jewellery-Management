# ERP data map: what each form fills by itself

This is the checklist behind the "retail-fast" pass (`ERP-RETAIL-PROMPT.md`).

**Legend**
- **Auto**: filled from data the system already has.
- **Default**: pre-selected or remembered; staff can change it.
- **Manual**: genuinely new information.

Autofilled fields get a faint tint and a tooltip naming where the value came from. A field the user has typed in is never overwritten.

## How it works

| Piece | File | What it does |
|---|---|---|
| Type-ahead search | `src/lib/lookups.ts` → `search()` | Returns at most 10 results. Kinds: customer, supplier, karigar, party, account, product, design, rawMaterial, salesOrderLine, purchaseRequest, variant. Accounts match name, code, GSTIN and mobile/phone (3+ digits). |
| Prefill | `src/lib/lookups.ts` → `prefill()` | Returns the field values for a picked record. Kinds: product, design, account, tag, voucher, salesOrderLine, purchaseRequest, rawMaterial, karigar, rate, exchange, variant. |
| Server actions | `src/app/erp/(app)/lookup-actions.ts` | `searchAction`, `prefillAction`, `quickCreateAccount` (inline "+ New customer / supplier / karigar", deduped by mobile). |
| Picker | `src/components/erp/autofill.tsx` → `EntityPicker` | Search box that posts a hidden input with the old `<select>` name, so the server actions did not change. |
| Typed key lookup | `autofill.tsx` → `LookupInput` | Runs on Enter or when leaving the field. Used for tag numbers and bill numbers. |
| Watcher | `autofill.tsx` → `AutoFill` | Refills when another field changes: purity → today's rate, karigar → their terms. |
| Keyboard | `src/components/erp/hotkeys.tsx` | F2 sale, F3 purchase, F4 receipt, F6 payment, `/` or Ctrl+K search, Ctrl+Enter / Alt+S save, Enter moves to the next field, Ctrl+D copies the line above, `?` opens help. `select[data-remember]` remembers the last choice. Forms clear their marks after a save. |
| Freshness | `src/lib/revalidate.ts` → `revalidateErp()` | Every ERP mutation refreshes the whole `/erp` tree (and the storefront for stock, product, order, rate and settings changes). No screen shows stale data after a save. |

## Forms

### Sale / purchase / other vouchers (`components/voucher-editor.tsx`)
| Field | Mark | Source |
|---|---|---|
| Series | Default | Last series used for this voucher type (localStorage) |
| Date, stock site | Default | Today; the user's site |
| Party | Manual (search) | `Account`, searched by name, mobile or GSTIN; inline "+ New customer / supplier" |
| GST type (CGST+SGST / IGST) | Auto | `Account.stateCode` vs company state |
| TCS | Auto | `Account.tcsPct` |
| Payment due | Auto | Today + `Account.creditDays` |
| Discount | Default (one click) | "Apply X% discount" from `Account.discountPct` |
| Walk-in mobile | Manual → Auto | A 10-digit mobile that matches an existing customer offers "Bill to this account" |
| Line (tag scan) | Auto | `lineForTag`: item, purity, weights, touch, stones, today's rate, labour. Focus moves to the next line. |
| Line (raw material, purchase) | Auto | Last PO rate for the material (`PurchaseOrderItem.rate`) |
| Payment mode | Default | Last mode used for this voucher type |
| Save | n/a | "Save & new" for sale, purchase, receipt, payment and expense: keeps series, date, site and rate-fixed, then clears the party and lines. "Save & print" and "Save & view" are also available. |
| `?order=` / `?from=` / `?account=` | Auto | Sales order lines, quotation or approval lines, or a party chosen on its account page |

### Sales order (`sales-orders/new`)
| Field | Mark | Source |
|---|---|---|
| Customer | Manual (search + quick-create) | `Account` (CUSTOMER); `?account=` preselects |
| Store, "Advance into" | Default | Remembered |
| Line product | Manual (search) | `Product` |
| Description, purity, size, gross/net wt, dia ct, dia ₹/ct, rate, MC ₹/g | Auto | Product, first variant, stones, today's `MetalRate`, making charge converted to ₹/g |
| Rate when purity changes | Auto | Today's `MetalRate` |
| Delivery date, PO ref, advance, remarks | Manual | |

### Job card (`job-cards/new`)
| Field | Mark | Source |
|---|---|---|
| Sales order line | Manual (search) | `SalesOrderItem`, open orders only; `?order=` preselects the first line |
| Order, product, design, purity, quantity, target net wt/pc, target dia/pc, due date, instructions | Auto | Order line, its order (delivery date) and product |
| Karigar | Manual (search + quick-create) | `Account` (KARIGAR) |
| Labour ₹/g, allowed loss %, touch | Auto | That karigar's last job card for the same purity, else any purity |
| Product / design (no order) | Manual (search) → Auto | Product or design weights and diamonds |

### Purchase order (`purchase-orders/new`)
| Field | Mark | Source |
|---|---|---|
| Supplier | Manual (search + quick-create) | `Account` (SUPPLIER / KARIGAR) |
| Purchase request | Manual (search) → Auto | Copies the PR's site, needed-by date and every line (material, qty, unit, last rate) |
| Line material | Manual (search) → Auto | Description, unit and last PO rate |
| Deliver to | Default | Remembered |

### Purchase request (`purchase-requests`)
| Field | Mark | Source |
|---|---|---|
| `?reorder=1` | Auto | Every raw material below `reorderLevel`, with the quantity short (`rawShortfalls()`). The dashboard's re-order rows link here. |
| Line material | Manual (search) → Auto | Description, unit |

### Product (`products/new`)
| Field | Mark | Source |
|---|---|---|
| Design | Manual (search) → Auto | Name, description, category, collection, purity, net wt (CAD, else approx.), size |
| Metal, making-charge type | Default | Remembered |
| Making charge value, gross wt | Manual | |

### Repair intake (`repairs`)
| Field | Mark | Source |
|---|---|---|
| Our tag | Manual (scan) → Auto | Item name, purity, gross/net wt in, buyer account or walk-in name and mobile (from the last sale of the tag) |
| Customer | Manual (search) | `Account` (CUSTOMER), or a new name and mobile (the action finds or creates the customer) |
| Store | Default | Remembered |
| Work requested, estimate, promised date, photo | Manual | |

The intake form is now above the list, and the pager is below the table.

### Exchange / buyback (`exchange`)
| Field | Mark | Source |
|---|---|---|
| Original tag | Manual (scan) → Auto | Customer (buyer), purity, weights, diamonds, description |
| Customer | Manual (search + quick-create) | |
| 24K rate, gold % | Default (server) | Today's rate and settings %, applied on save when left blank |

### Refund (`refunds`)
| Field | Mark | Source |
|---|---|---|
| Bill / online order no. | Manual → Auto | Amount still refundable (total minus non-rejected refunds), customer, payment mode |

### HO inward arrival (`inward`)
| Field | Mark | Source |
|---|---|---|
| Supplier | Manual (search) | |
| SKU | Manual (search) → Auto | Standard gross/net wt and diamond ct per piece (`variant` prefill) |

### CRM task (`crm/tasks`)
Party is a search box (customer, supplier or karigar).

## Whole-table `<select>`s removed

Each of these now uses a type-ahead search instead of loading a whole table:
- Voucher editor: all accounts. They are now loaded only for journal-style vouchers (Receipt, Payment, Journal, Contra, Expense, CN/DN), and only the columns used.
- Variants and raw materials in the voucher editor load only for the voucher types that show them.
- `sales-orders/new`: customers, products.
- `job-cards/new`: karigars, products, designs, all open orders.
- `purchase-orders/new`: suppliers, raw materials.
- `purchase-requests`: raw materials.
- `products/new`: designs.
- `repairs`: customers.
- `exchange`: customers.
- `refunds`: customers.
- `inward`: suppliers, all variants.
- `crm/tasks`: all parties.

Left as dropdowns because the lists are short and fixed:
- sites, cash/bank accounts;
- categories and collections, account groups;
- staff, banks;
- the job card material-issue list.

## Mutations and the screens they refresh

Every `revalidatePath` in the ERP `*-actions.ts` files and in `daily/actions.ts` now goes through `revalidateErp(topics)`. That call refreshes the whole `/erp` layout, so the following stay current after any save:
- dashboard, lists, detail pages;
- header approvals count and 22K rate.

The storefront (`/`) is also refreshed for the `stock`, `products`, `orders`, `rates` and `settings` topics. Actions that redirect after creating a record call it before the redirect.

## Connected detail pages

| Page | Now shows |
|---|---|
| Product | Stock by site (link to its tags), open customer-order lines (with a "Job card" link), jobs in production, recent sales |
| Account (customer) | Open orders (with "Bill" when ready), repairs in progress, exchanges, recent bills, and New sale / New order buttons |
| Account (supplier / karigar) | Open POs, open jobs, recent bills, and New purchase / Issue metal buttons |
| Tag query | Link to the product, plus after-sale history (repairs and exchanges for the tag) under the voucher and movement history |
| Sales order | "New job card" on the production section (the chain of job cards and vouchers was already there) |
| Design | Registered products (already there) |

## Still manual

- Weights a karigar or scale reports: gross wt out, received weights at inward/QC.
- Prices the store decides: making charge value on a new product, estimates on repairs.
- Free text: remarks, reasons, notes.
