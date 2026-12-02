# Prompt: Professional UI overhaul for the Aurum ERP admin panel

## Context
The ERP admin panel (`/erp/**`, Next.js 16 + Tailwind 4, `jewellery-platform/`) now has all 19 modules, but the pages were built quickly with inconsistent markup. Examples:
- Raw `<table className="tbl">` with mixed column alignment.
- Ad-hoc pill filters, cramped inline forms and long one-line JSX.
- Inconsistent page headers and empty sections.
- No real empty, loading or error states.

The goal is an enterprise-grade, consistent look (think Zoho Books / Linear / Stripe dashboard) **without changing any business logic, server actions, field names or routes**. The storefront `(shop)` is out of scope.

---

## The prompt to run

> Restyle the ERP admin panel in `src/app/erp/**` and `src/components/**` so it looks like a polished, professional SaaS back office. Do not change server actions, Prisma queries, form field `name`s, or URLs. Work in this order and keep `npx tsc --noEmit`, `npx eslint src prisma` and `npx next build` green after each phase.

### Phase 1 – Design tokens & base utilities (`src/app/globals.css`)
- Define a neutral palette and use it everywhere:
  - `stone` for UI chrome.
  - `gold-600` as the single accent colour.
  - emerald, amber, red and blue for status only.
  - Remove gradients from data UI. Keep them only on the login screen and the sidebar logo.
- Typography:
  - Inter (or the existing sans) at 14px for body text.
  - The serif font only for page titles.
  - `tabular-nums` on all numbers.
  - One scale: 12, 13, 14, 16, 20, 24.
- Spacing on a 4px grid. Cards are `rounded-xl border border-stone-200 bg-white shadow-sm` with no heavy shadows.
- Rework the `@utility` classes:
  - `btn` variants get consistent 36px height (32px for `btn-sm`), focus rings and disabled states.
  - `input`/`select` share the same 36px height, border, focus ring and placeholder colour.
  - `field-label` becomes 12px medium stone-600 and is not uppercase.
  - `tbl` gets sticky header, 12px uppercase stone-500 header text, 44px rows, row hover, right-aligned numeric columns, zebra-free, a `tfoot` totals style, and an overflow wrapper.
- Tone down the earlier animations inside `/erp`:
  - Keep only 150–200ms fades and hover transitions.
  - Remove the stagger, sheen and pop effects on badges in data tables.
  - Respect `prefers-reduced-motion`.

### Phase 2 – Component kit (`src/components/ui.tsx` + new `src/components/erp/*`)
Build reusable pieces and replace ad-hoc markup with them:
- **`PageHeader`**:
  - Breadcrumb (from the `back` prop), then title and subtitle.
  - Right-aligned primary and secondary actions.
  - An optional tab row underneath.
- **`FilterBar`**: a segmented control for status/type filters (replaces the `btn-sm rounded-full` pill rows), a search input with an icon, and a reset button.
- **`DataTable`**:
  - Typed `columns` with `align`/`format` (money, weight with 3 decimals, date, badge).
  - Empty state, totals row and an optional row link.
  - Horizontal scroll on mobile.
  - Wraps the existing `tbl` markup.
- **`StatCard`** (restyle of `Stat`): label, value, optional delta or hint, and an optional icon. Use it in fixed 4-up grids.
- **`FormSection`**: card with a title, a description column on the left and a fields grid on the right (two-column settings layout). Put labels above inputs. Give the submit button a sticky footer bar in long forms.
- **`Badge`**: one size; a soft background, a dot and text. Keep the existing `TONES` map but make the colours consistent (success, warning, danger, info, neutral).
- **`EmptyState`**: icon, one line of text and a primary action.
- **`Stepper`**: for HO inward stages, design stages and the procurement flow (replaces the ad-hoc `<ol>` pills).
- **`KeyValue`** (restyle of `KV`): a two-column definition list with muted labels.
- Icons: add `lucide-react` (pin an exact version) and use 16px icons in the nav, buttons and stat cards.

### Phase 3 – App shell (`src/app/erp/(app)/layout.tsx`, `src/components/erp-nav.tsx`)
- Sidebar:
  - 248px wide, either white with a stone-200 border or the current dark `stone-950`, used consistently.
  - Collapsible groups, an icon per item, a stronger active state, and a scroll area.
  - The user card at the bottom gets an avatar with initials.
- Top bar:
  - Global search (tag / voucher / customer → existing `/erp/tag-query`, `/erp/vouchers?q=`, `/erp/accounts?q=`).
  - A current-site badge, today's 22K rate, and an approvals count bell linking to `/erp/approvals`.
- Mobile: replace the horizontal link strip with a drawer.
- Fix the active-state logic so `/erp/vouchers/new?type=SALE` highlights "Sale Bill" and not "Vouchers".

### Phase 4 – Apply to every page (pattern, not one-offs)
Refactor each list page to the same pattern:
- **List pages:** PageHeader → FilterBar → StatCards (when present) → DataTable.
- **Detail pages:** header with status badge and actions, then two columns: KeyValue cards on the left, action forms on the right on desktop. Below that, tables for lines, history and ledger.
- **Forms:** FormSection cards, with dense grids broken into labelled groups. Never more than 4 inputs per row on desktop or 1 on mobile.

Representative files:
- `vouchers/page.tsx`, `vouchers/[id]/page.tsx`
- `components/voucher-editor.tsx`: spreadsheet-like grid with fixed column widths, sticky totals panel on the right and keyboard-friendly inputs.
- `sales-orders/*`, `purchase-orders/*`, `job-cards/*`, `inward/[id]` (Stepper)
- `tag-stock`, `tag-query`, `reports/[slug]`, `settings` (sectioned settings page with a left anchor nav), `crm/leads` (kanban cards), `page.tsx` (dashboard)
- `account-form.tsx`, `daily/page.tsx`

Move the long one-line JSX into readable multi-line components while doing this.

### Phase 5 – Dashboard polish (`src/app/erp/(app)/page.tsx`)
- Row 1: four KPI cards (sales today, receivables, payables, stock value).
- Row 2: a 30-day sales trend chart (a small inline SVG sparkline/area, no heavy library) and a store split bar.
- Row 3: production pipeline Stepper counts, an approvals queue list, low stock / re-order alerts, and today's metal rates.

### Phase 6 – States & details
- `loading.tsx` skeletons per section; `error.tsx` with a friendly retry.
- Toasts for `ActionForm` ok/error instead of inline text (`src/components/action-form.tsx`).
- Confirmation dialog for destructive buttons (cancel voucher, cancel PO, close audit).
- Indian number formatting is consistent via `src/lib/format.ts` (`money`, `grams`, `date`).
- Print pages (`/erp/print/*`) stay plain black-on-white A4 but get cleaner borders and fonts.
- Accessibility: visible focus, `aria-label` on icon buttons, contrast ≥ 4.5:1.

### Phase 7 – Verify
- Run `npx tsc --noEmit`, `npx eslint src prisma` and `npx next build`.
- In the browser, log in as `admin@aurum.test` / `Demo@1234` and screenshot:
  - dashboard, sale voucher editor, tag stock, sales order detail, inward stepper, settings, a report;
  - each at 1440px and at 375px (mobile).
- Confirm no layout overflow, no server errors in the dev logs, and that every form still submits: post one sale, one GRN QC, and one inward step.
