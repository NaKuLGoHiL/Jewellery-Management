# Aurum — Jewellery Business Platform (Phase 1 prototype)

An integrated jewellery ERP and e-commerce website on **one backend and one database**.
Every physical piece carries a unique tag number, so a sale in a store immediately
removes it from the website, and an online order reserves an exact piece.

**Stack:** Next.js 16 (App Router, Server Actions) · TypeScript · PostgreSQL 16 · Prisma 6 · Tailwind CSS 4

## Run it locally

```bash
cp .env.example .env          # set DATABASE_URL and a random SESSION_SECRET
npm install
npx prisma migrate dev        # create tables
npm run db:seed               # load demo data (wipes existing data)
npm run dev                   # http://localhost:3000
```

- Storefront: <http://localhost:3000>
- ERP: <http://localhost:3000/erp>

### Demo accounts (local seed data only)

Every account uses the password `Demo@1234` (set in `prisma/seed.ts`).

| Who | Email | Sees |
| --- | --- | --- |
| Administrator | admin@aurum.test | Everything, including users, roles and audit log |
| Design Manager | design.manager@aurum.test | Approves or rejects designs |
| Designer | designer@aurum.test | Creates designs and uploads CAD revisions |
| Merchandiser | merch@aurum.test | Product master, SKUs, metal rates |
| Warehouse Manager | warehouse@aurum.test | Receive, tag, transfer, adjust (Central Warehouse only) |
| Store Staff | store.bandra@aurum.test | POS quick sale and transfers (Bandra Store only) |
| E-commerce Manager | ecom@aurum.test | Online order fulfilment |
| Customer (shop) | priya@example.test | Storefront account with order history |

## What Phase 1 covers

| Module (scope doc) | Status | Where |
| --- | --- | --- |
| M1 Product Development | ✅ Design code, category/collection, CAD/image/3D uploads, revision history, submit → approve / revise / reject with mandatory comments, final CAD marked on approval, a designer cannot approve their own design | `/erp/designs` |
| M2 Product Master & SKU | ✅ Auto product code + SKU per size, metal/purity, gross/net weight, diamonds & gemstones, making charges (per g / % / fixed), live pricing, hallmark flag, images, status, online visibility, products created only from approved designs | `/erp/products`, `/erp/metal-rates` |
| M8 Inventory | ✅ Locations, item-level tags (barcode-ready), HUID & certificate per piece, receive/tag, two-step transfers (dispatch → receive), reservation, damaged/lost adjustments with reason, full movement history, stock valuation | `/erp/inventory`, `/erp/locations` |
| M10 Store Operations | 🟡 POS quick sale by tag scan (creates a store bill and payment). Full POS, cash drawer and day-end are later | `/erp/inventory` |
| M17 Dashboards | 🟡 KPIs, sales by channel, stock by location/category, out-of-stock SKUs; users without a dashboard are sent to their main screen | `/erp` |
| M19 Security & Approvals | ✅ Users, roles, module + action permissions (editable matrix), location-scoped staff, design approval workflow, audit log, login history, brute-force lockout, httpOnly signed sessions | `/erp/users`, `/erp/roles`, `/erp/audit` |
| M20 E-commerce Orders | ✅ Online order creation, piece reservation, payment status, pack → ship (tracking) → deliver, cancel with stock release and refund, customer tracking page | `/erp/orders`, `/account` |
| Storefront | ✅ Home, categories/collections, search & filters, product page with price breakup and size selection, wishlist, bag, checkout, accounts, order tracking | `/` |

### Key business rules implemented

- **One piece, one sale.** Reservation and sale use a conditional update (`status = IN_STOCK → RESERVED/SOLD`) inside a transaction (`src/lib/inventory.ts`). If the website and a store go for the same piece at once, one of them gets a clear "no longer available" error.
- **Online/offline sync.** Website availability is a live count of `IN_STOCK` pieces, so store sales, transfers and damage show up online straight away.
- **Unpaid orders expire.** Pieces are held for 15 minutes; unpaid orders are cancelled and their pieces released (`expireStaleReservations`).
- **Prices follow the metal rate.** Price = net weight × today's rate + making charge + stone value + 3% GST. The order stores the breakup at the time of sale.
- **Segregation of duties.** Designers cannot approve their own designs. Staff tied to a location can only act on stock at that location. Every change is written to the audit log.

## Project structure

```
prisma/schema.prisma      data model (users/roles, designs, products/SKUs, inventory, orders)
prisma/seed.ts            demo data
src/proxy.ts              optimistic auth redirects (Next 16 "proxy", formerly middleware)
src/lib/                  db, auth/session, permissions, pricing, inventory engine, catalogue
src/app/erp/(app)/        ERP screens + server actions (*-actions.ts)
src/app/(shop)/           storefront screens + server actions
src/components/           shared UI
```

## Prototype shortcuts to replace before production

- **Payments** are simulated on `/account/orders/[n]/pay`. Replace with a Razorpay/Stripe checkout and a signature-verified webhook that calls the same confirm/release logic.
- **Product and design images** are procedural SVG renders made by `prisma/art.ts`. The seed writes them to `public/images/`, and `npm run db:seed` regenerates them (it also resets the demo data). Swap in real photography by uploading images on the product page.
- **File uploads** go to `public/uploads/`. Move them to S3/object storage with signed URLs, especially private CAD files.
- **Shipping** tracking numbers are typed by hand. Integrate a courier API (Shiprocket, Delhivery).
- **2FA, password policy and session revocation** are not built yet (M19 extras).
- No automated test suite yet. Add integration tests around `src/lib/inventory.ts` first.

## Roadmap (next phases)

1. Procurement (M5), raw material (M4), vendor job work (M6, company vs vendor-owned metal), production planning (M3), head-office inward/QC (M7)
2. Full POS & store admin (M10), sales orders/quotations (M9), repairs (M11), lifetime exchange (M12), refunds (M13), consignment (M14)
3. Finance & accounts (M15), CRM & marketing (M16), reports with CSV/PDF export (M18)

## ERP modules (admin panel)

| # | Module | Where |
|---|---|---|
| 1 | Product development, design info sheet, CAD→RPT→sample stages | /erp/designs, /erp/designs/[id]/sheet |
| 2 | Product master & SKU | /erp/products |
| 3 | Production planning (MRP vs stock) | /erp/production |
| 4 | Raw material (metal, diamonds, findings, packaging) | /erp/raw-materials |
| 5 | Procurement: PR → PO → GRN → QC → bill | /erp/purchase-requests, /erp/purchase-orders |
| 6 | Vendor job work (fine-metal accounting, loss, labour) | /erp/job-cards |
| 7 | HO inward: QC → HUID → certification → tagging | /erp/inward |
| 8 | Inventory: tag stock, query/modify, physical stock, re-order, labels | /erp/tag-stock, /erp/tag-query, /erp/stock-audit, /erp/reorder |
| 9 | Sales orders (retail/HNI/corporate/online), quotation, sale bill | /erp/sales-orders, /erp/vouchers/new?type=SALE |
| 10 | Store operations, daily entry & day close | /erp/inventory, /erp/daily |
| 11–14 | Repairs, lifetime exchange/buyback, refunds, consignment/approval | /erp/repairs, /erp/exchange, /erp/refunds, /erp/consignment |
| 15 | Finance: vouchers, ledgers, GST, bank reco | /erp/vouchers, /erp/accounts |
| 16 | CRM: customer 360, leads, to-do, campaigns | /erp/crm |
| 17–18 | Dashboards & ~35 reports with CSV | /erp, /erp/reports |
| 19 | Approvals (maker-checker), settings, roles, audit | /erp/approvals, /erp/settings |

Extra demo logins (password `Demo@1234`): store.manager@, accounts@, purchase@, production@, qc@, crm@ (all `@aurum.test`).
