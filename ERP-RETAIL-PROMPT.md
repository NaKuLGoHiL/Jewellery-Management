# Master prompt: plain, fast, connected Aurum ERP for retailers

Paste everything below the line into a new session, run from the `jewellery-platform/` folder.

---

## Who this is for

The Aurum ERP (`/erp/**`, Next.js 16 + React 19 + Tailwind 4 + Prisma 6) goes to **jewellery retailers**. Counter and back-office staff enter hundreds of entries a day: sale bills, purchases, repairs, orders, job cards and stock moves.

They want:
1. A **plain, calm, professional screen**: no flashy cards, gradients, rings, serif headings or animations. It should look like a finished product, not a prototype or a concept shot.
2. **Speed above everything**:
   - pages open instantly;
   - forms can be filled from the keyboard;
   - fewer fields to type.
3. **Connected data**: anything the system already knows must fill itself in. Add a product once, and every later screen that needs that product (sales order, job card, voucher, repair, exchange, report) fetches its details automatically. Only genuinely new information gets typed.

Work through the phases in order. After each phase:
- run `npx tsc --noEmit`, `npx eslint src prisma` and `npx next build`, and keep them green;
- after a build, run `rm -rf .next/dev .next/cache` and restart the dev server.

Do not commit or push until asked.

## Ground rules
- **The storefront `(shop)` is out of scope** and must look exactly the same.
- **The server stays the authority.** Autofill is a convenience in the form; every server action still validates and recomputes prices, weights, GST and stock on save. Never trust a client-sent rate or total where the server already computes one.
- **Autofilled values stay editable**, unless they are facts that must not drift (for example an item's tag number or an existing voucher's number). Show where a value came from as a small grey hint, e.g. "from product PRD-00014" or "today's 22K rate".
- **Schema changes:**
  - Additive only (new indexes, new nullable columns), through a Prisma migration.
  - No data loss.
  - Seed data stays fictional (`@aurum.test`).
- **Credentials:**
  - Never commit `.env`.
  - Use only the seeded test login (`admin@aurum.test` from `prisma/seed.ts`) on localhost.
- **Print pages (`/erp/print/*`) are out of scope:** leave them as they are.

---

## Phase 0: Audit first (write it down, change nothing)

Create `docs/erp-data-map.md`. For **every ERP entry form** (each `new/page.tsx`, inline forms in list pages such as repairs, exchange, refunds, purchase requests and consignment, `voucher-editor.tsx`, `account-form.tsx`, daily entry, settings):

1. List each field, its `name`, and whether the user must type it or the system already knows it. If the system knows it, name the source table and column.
2. Mark each field: **Auto** (fill it), **Default** (pre-select, editable) or **Manual** (genuinely new).
3. Note each place where a whole table is loaded into a `<select>`. Account selects are known to load every account in at least these files: `page.tsx`, `exchange`, `purchase-orders/new`, `crm`, `crm/tasks`, `tag-stock`, `repairs`, `repairs/[id]`, `daily/summary.ts`, `accounts`.
4. Note each server action that mutates data, and which pages show that data. This is to find stale screens after a save; the `*-actions.ts` files today call `revalidatePath` only for their own page.

This map is the checklist for Phases 3–5. Things already known from a first look, which you should confirm:

| Form | Today | Should auto-fetch |
|---|---|---|
| Sales order (`sales-orders/new`) | `productId[]` is picked, then `description`, `purity`, `grossWeight`, `netWeight`, `diamondCts`, `diaRate`, `labour`, `rate` and `size` are typed | Everything from the product, its variant and its design. The rate comes from today's `MetalRate` for the purity, or `fixedRate` when `rateFixed`. Labour comes from the product's making charge. |
| Job card (`job-cards/new`) | `salesOrderId`, `designId` and `productId` are picked; `purity`, `targetNetWt`, `targetDiaCts`, `touch`, `labourRate` and `quantity` are typed | Pick a sales order line and fill the product, design, purity, weights, diamond carats, quantity and due date (the order's delivery date). The labour rate and allowed loss % come from this karigar's most recent job card for the same purity, else the settings default. |
| Purchase order (`purchase-orders/new`) | `requestId` is picked; lines are typed | Copy the purchase request's lines. Picking a `rawMaterialId` fills its unit and its last purchase rate, else `RawMaterial.rate`. Suggest that material's last supplier. |
| Purchase request | lines typed | `rawMaterialId` fills the unit. "Add everything below reorder level" pre-fills from `ReorderLevel` and stock. |
| Product (`products/new`) | `designId` is picked; name, category, collection, metal, purity, weights and size are typed | Picking a design fills its name, category, collection, purity (`Design.purity`), net weight (`cadGoldWt`, else `approxGoldWt`), diamond carats, stones (`DesignStone`) and size (`sizeSpec`). |
| Repair (`repairs`) | `ourTag`, `mobile`, `customerName`, `itemName`, `purity` and weights are typed | Typing `ourTag` finds the `InventoryItem` and the sale voucher that sold it, and fills the customer account, item name, purity and weights. Typing `mobile` finds the account (Phase 3 picker). The promised date defaults to today + N days from settings. |
| Exchange (`exchange`) | `originalTag`, `purity`, weights, `metalRate` and `metalPct` are typed | `originalTag` fills the original item and sale (weights, purity, diamond carats, sold-to account). `metalRate` is today's rate for the purity. `metalPct` and `diamondPct` come from `CompanySetting.exchangeGoldPct`/`exchangeDiamondPct`, or the buyback %s when `kind` is buyback. |
| Refund (`refunds`) | `sourceRef`, `amount` and `accountId` are typed or picked | `sourceRef` (a voucher number or online order number) fills the account, the amount paid minus earlier refunds, and the mode of the original payment. |
| Voucher editor (`voucher-editor.tsx`) | Tag scan already fills a line (`lookupTag` → `lineForTag` in `src/lib/tag-line.ts`). The customer is a plain `<select>`; the walk-in name and mobile are typed. | The account picker searches by name, mobile, GSTIN or code. Picking an account shows its balance, credit limit and loyalty points, applies `discountPct`, sets the due date from `creditDays`, and switches intra/inter-state GST from `stateCode`. Typing a walk-in mobile that matches an account offers to attach it. Purchase lines take stone rates from `StoneRate`. Raw-material lines take the unit and rate from `RawMaterial`. |
| Account (`account-form.tsx`) | everything typed | GSTIN fills the state code and PAN (characters 1–2 and 3–12). Pincode fills the city and state from a small built-in table of Indian states, with no external API. Before creating, warn about duplicates by mobile, GSTIN or PAN. |
| CRM lead → won | converts to an account | Make sure later sale and order screens find that account by the lead's mobile. |

---

## Phase 1: Back to the simple UI

The last two redesigns (`f572706` lavender workspace, `ccde726` Maison theme) were too decorative for retail counters. Go back to the **plain look of the ERP as it was at commit `ee33e4d`**: white cards, neutral stone greys, one muted accent, dense tables. Use `git show ee33e4d:<path>` as the reference for colours, spacing and type, but do **not** blindly check out old files, because these useful later additions must stay:
- global search (`/erp/search`, top-bar form);
- mobile drawer (`src/components/erp/mobile-drawer.tsx`);
- approvals bell;
- 22K rate chip;
- ActionForm toasts;
- `error.tsx` and `loading.tsx`;
- `Stepper`;
- segmented filters (`.seg`);
- `FilterBar` and `DataTable`;
- the `grid-cols-1` overflow fix on the dashboard.

Do this:
1. **Colours** (`src/app/globals.css`, `.erp` block):
   - Neutral palette: white surface, `#f6f6f4` page, `#e7e5e4` borders, `#1c1917` text, `#57534e` secondary text.
   - A single accent: the ERP's old muted gold `#8a6a2f`, or the stone-800 dark, for primary buttons only.
   - Status colours stay plain green, amber, red and blue at 600/700 on 50 backgrounds.
   - No gradients, glows, coloured shadows, onyx hero, champagne or gem palette.
   - Delete the unused tokens.
2. **Type:**
   - One sans font (the existing Plus Jakarta Sans/Inter variable) everywhere, including page titles.
   - Remove `.erp-display` and every serif use in the ERP.
   - Base size 14px; tables 13px; page titles 20px semibold.
   - `tabular-nums` on all numbers.
3. **Density:**
   - Inputs and buttons 36px high (32px in tables).
   - Card radius 8–12px, 1px border, at most `shadow-sm`.
   - Table rows 40px.
   - Page padding 16–24px.
   - The goal is more rows and fields visible without scrolling.
4. **Shell** (`src/app/erp/(app)/layout.tsx`, `erp-nav.tsx`):
   - Sidebar 232px, plain white with a border, a text logo "Aurum ERP", and grouped nav with icons.
   - The active item is a light grey pill with dark text.
   - Remove the big avatar tile and the coloured "Sale bill / Purchase" block. Put the user's name and role as one line at the bottom with Sign out.
   - Top bar 56px: page-independent search, 22K rate, approvals bell and a "New sale (F2)" button.
   - No greeting, no live clock, no long date.
5. **Dashboard** (`src/app/erp/(app)/page.tsx`), turned into a work screen rather than a showcase:
   - **Row 1:** four plain KPI cards (Today's sales, Receivable, Payable, Cash & bank), each a label and a number.
   - **Row 2:** "Needs action" lists as compact tables (pending approvals, orders due in 7 days, repairs promised today or overdue, job cards overdue, items below reorder level), each linking to the record.
   - **Row 3:** today's metal rates and a 7-day sales table, or one small plain bar row.
   - Remove `HeroCard`, `QuickTile`, `RingStat`, `MiniCalendar` and `FeedList` from use, and delete them from `workspace.tsx` once unused.
6. **Motion:**
   - Delete `src/app/erp/(app)/template.tsx`. It replays a 0.5s blur-in animation on every page change.
   - Remove all ERP animations (stagger, pop, ring, bar, tile lift, drawer slide can stay at ≤150ms) and the `.erp-tile` hover lift.
   - Keep only instant colour changes on hover and focus.
7. **Login:** a plain centred card on the light page; no brand panel.

---

## Phase 2: Speed

Measure before and after, and put the numbers in the final report. For 10 key pages (dashboard, vouchers, the sale editor, tag stock, accounts, sales orders, repairs, job cards, products, a report), record:
- server render time: dev log or a `console.time` wrapper;
- the number of Prisma queries per request: enable Prisma query logging temporarily;
- JS shipped to the page: `next build` output.

1. **Database:**
   - Look at every list page's `where`/`orderBy` and every lookup in Phase 3. Add the missing `@@index`es: there are only 11 today. Likely candidates:
     - `Voucher(type, date)`, `Voucher(accountId)`, `Voucher(number)`
     - `InventoryItem(tagNumber)`, `InventoryItem(status, locationId)`, `InventoryItem(productId)`
     - `Account(mobile)`, `Account(gstin)`, `Account(name)`
     - `LedgerEntry(accountId, date)`
     - `SalesOrder(status, deliveryDate)`
     - `Repair(status, promisedDate)`
     - `JobCard(status, dueDate)`
     - `MetalRate(metal, purity, effectiveFrom)`
     - `StockMovement(itemId)`
   - Add them in one migration.
   - Remove N+1 queries; use `select` to fetch only the columns used.
2. **Lists:**
   - Every list paginates on the server: 50 rows, `?page=`, plus total count.
   - Search and filters run in SQL, not in JS after fetching all rows.
3. **Big dropdowns:** replace every "load all accounts/products/materials into a `<select>`" with the Phase 3 search picker. A page must never ship the full accounts table to the browser.
4. **Streaming:**
   - Wrap slow dashboard and report sections in `<Suspense>` with a light skeleton, so the page shell appears at once.
   - Run independent queries with `Promise.all`.
5. **Navigation:**
   - Keep `next/link` prefetch on the nav.
   - Make the sale editor and other heavy client components load only what they need. Check `voucher-editor.tsx` for anything that could be server-rendered.
6. **Saving:**
   - After saving a voucher or entry, offer **"Save & new" (default for SALE/PURCHASE/RECEIPT/PAYMENT)**, which keeps the series, location, date and rate-fixed choice and clears the lines. Offer "Save & print" too.
   - Disable the button while pending and show "Saving…". No full-page reload.
7. **Targets** on a seeded local DB:
   - list pages render in under 300 ms on the server;
   - the sale editor is interactive in under 1 s;
   - each autofill lookup round trip takes under 150 ms.

## Phase 3: Keyboard-first entry and a shared lookup layer

**Keyboard:**
- **Global shortcuts** (a small client hook in the ERP layout, ignored while typing in a field only where that would conflict):
  - `F2` new sale
  - `F3` new purchase
  - `F4` receipt
  - `F5` payment
  - `/` or `Ctrl+K` focus search
  - `Alt+S` / `Ctrl+Enter` save
  - `Esc` closes drawers and menus
- List the shortcuts in a `?` help popover.
- **In forms:**
  - `Enter` moves to the next field (not submit) in grid/line inputs.
  - `Enter` on the last cell of a line adds a new line and focuses its first cell (tag no.).
  - `Ctrl+D` duplicates the line above.
  - `Delete` on an empty line removes it.
- Autofocus the first field the user needs: the tag scan for a sale, the account picker for receipts.
- **Remember per user** (localStorage is fine): last location, series and payment mode. Pre-select them.
- **Number inputs:**
  - no spinners;
  - select-all on focus;
  - `inputmode="decimal"`;
  - format weights to 3 decimals and money to 2 on blur.

**Lookup layer** (the base of every autofill):
- `src/lib/lookups.ts`: server-only functions that each return one ready-to-use, typed prefill object:
  - `productPrefill(productId | code, variantId?)`: name, category, metal, purity, weights, stones, making charge type/value, HSN, today's rate for the purity, and stock count by location.
  - `designPrefill(designId)`
  - `accountSummary(accountId)`: name, mobile, GSTIN, state code, balance (from `LedgerEntry`), credit limit, credit days, discount %, loyalty points, last 5 vouchers.
  - `findAccounts(query)`: matches name, mobile, GSTIN or code; at most 10 results.
  - `itemByTag(tag)`: reuses `lineForTag`, and adds sale history (which voucher sold it and to whom).
  - `voucherByNumber(no)`: party, items, totals and amount already refunded.
  - `salesOrderLine(lineId)`
  - `purchaseRequestLines(requestId)`
  - `rawMaterialPrefill(id)`: unit, last purchase rate and supplier.
  - `karigarDefaults(karigarId, purity)`
  - `todayRates()`
  - `exchangeDefaults(kind)`
- Expose them through `src/app/erp/(app)/lookup-actions.ts` as server actions that check `requireStaff(<right permission>)`.
- **Reusable client components** in `src/components/erp/`:
  - `EntityPicker`: a type-ahead combobox for accounts, products, raw materials, karigars, sales orders and designs.
    - Debounced (150 ms) calls to `find*`.
    - Keyboard: arrow keys, `Enter`, `Esc`.
    - Shows a secondary line (mobile, code, balance).
    - "+ New account" opens a quick-create mini form inline and selects the result without leaving the page.
    - Accessible: `role="combobox"`, `aria-expanded`, `aria-activedescendant`.
    - Posts a hidden input with the same `name` the form already uses, so server actions don't change.
  - `useAutofill`: a hook that calls a lookup when a key field changes and fills only the fields the user hasn't edited by hand (track "dirty" per field). It shows the "from …" hint and a small "refill" link.
- **Cache within a session:** keep a small in-memory LRU in the client, e.g. scanning the same tag twice doesn't refetch. No stale cross-request server cache for prices or stock.

## Phase 4: Wire autofill into every form

Using the Phase 0 map and the Phase 3 tools, convert each form so only Manual fields need typing. At minimum, cover every row of the Phase 0 table. Also:
- **Sales order → job card → inward → tag → sale:**
  - a job card created from a sales order links back to it;
  - the inward created from the job card's receipt carries the product, purity and weights;
  - the tag created at tagging carries the product and sales order;
  - when that tag is scanned on a sale bill for the same customer, the editor shows "Against order SO-xxx (advance ₹…)" and applies the advance.
- **Purchase request → PO → GRN:**
  - a PO created from a request copies its lines;
  - a GRN from a PO copies the ordered quantities, still pending;
  - the reorder page has "Create request for selected".
- **Metal rates:** wherever a rate field exists, it defaults to today's `MetalRate` for that purity, unless the document is rate-fixed. If today's rate isn't set yet, show a clear banner "Set today's bhav" linking to `/erp/metal-rates`, with no silent zeros.
- **Customer 360:**
  - in any party picker, after selection, show a one-line summary (balance Dr/Cr, overdue amount, credit limit used %, loyalty points);
  - warn, without blocking, when a sale exceeds the credit limit.
- **GST:** intra/inter-state comes from the party's `stateCode` against `CompanySetting.stateCode`, for walk-ins too (default intra-state).

Every autofill must have a test case in the verification run, below.

## Phase 5: Connected pages and fresh data

- **Detail pages link everything related.** Each detail page shows compact tables of the records connected to it, each linking through:
  - **Product:** stock by location and status, open sales orders, job cards, recent sales, its design.
  - **Account:** ledger with running balance, vouchers, sales orders, repairs, exchanges, refunds, leads.
  - **Tag / inventory item:** full movement history, the purchase/inward it came from, the sale that sold it, any repair or exchange.
  - **Sales order:** its job cards, inwards, tags, advance receipts and final sale.
  - **Design:** products made from it, job cards.
- **No stale screens after a save:**
  - Replace the scattered `revalidatePath` calls with a small helper, e.g. `revalidateErp(["vouchers", "stock", "accounts:<id>", "dashboard"])`. It invalidates every page that shows the changed data, e.g. a sale invalidates vouchers, tag stock, the account, reports and the dashboard KPIs.
  - Use the Phase 0 mutation map to make the list complete.
- **One place to edit each fact.**
  - Product details are edited only on the product page.
  - Vouchers and orders store the snapshot they need for history (prices at sale time), but screens that show *current* data (stock, product info, account balance) always read the live tables.

## Phase 6: Verify and report

1. tsc, lint, build, and the Prisma migration applies cleanly on the local DB (`localhost:5432/jewel_erp`).
2. **Speed table:** before/after server render time and query count for the 10 pages, plus lookup round-trip times.
3. **Keystroke test** for a 3-line sale bill (one known customer by mobile, three tags, cash payment). Count keystrokes and clicks before and after, and report both.
4. **Autofill test**, in the browser pane against the seeded data, logged in as the seeded admin:
   - create a new product from a design and confirm the fields came from the design;
   - create a sales order using that product and confirm the details, rate and making charge filled in;
   - create a job card from that order line;
   - create a repair by tag and confirm the item and customer filled in;
   - create an exchange by original tag;
   - create a refund by voucher number;
   - create a PO from a purchase request;
   - post a sale using a customer found by mobile and confirm the GST type, discount and due date.

   After each save, confirm the related list and detail pages show the change without a manual reload.
5. **Screenshots** at 1440px and 375px:
   - dashboard;
   - sale editor with the account picker open;
   - sales order form after autofill;
   - an account detail (customer 360);
   - a product detail.

   The screens must look plain and consistent, with no horizontal overflow at 375px.
6. Confirm the storefront (`/`, `/shop`, one product page) is unchanged.
7. Report:
   - what changed per phase;
   - the data map location;
   - the speed and keystroke numbers;
   - anything left Manual on purpose and why.

   Don't commit.
