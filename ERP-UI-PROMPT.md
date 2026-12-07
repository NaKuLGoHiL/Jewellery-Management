# Master prompt: Convert the Aurum ERP to the "soft workspace" dashboard UI

> Paste everything below the line into a fresh Claude Code session opened in `jewellery-platform/`.
> Attach the reference screenshot (HR dashboard: "Good afternoon Ahmed!", blue timer card, quick-action tiles, calendar, ring charts) when you send it.

---

## Role and goal

You are a senior product designer and front-end engineer. Restyle the **entire ERP admin panel** (`src/app/erp/**`, `src/components/erp-nav.tsx`, `src/components/ui.tsx`, `src/components/erp/*`, `src/components/voucher-editor.tsx`, `src/components/account-form.tsx`, `src/components/action-form.tsx`) so it matches the attached reference: a bright, friendly, card-based workspace dashboard. Apply it to **every** ERP page, not only the dashboard.

This is Next.js 16 (App Router, Turbopack) with React 19, Tailwind 4 (`@theme inline`, `@utility`), Prisma 6 and lucide-react. Before writing code, read the relevant guide in `node_modules/next/dist/docs/`, as `AGENTS.md` asks.

## Hard rules (do not break)

1. **Logic is frozen.** Do not change:
   - server actions (`*-actions.ts`), Prisma queries, form field `name`s or URLs/routes;
   - permission checks (`requireStaff`, `PermissionKey`, the `NAV[].perm` filtering) or print pages' A4 output.
   Visual and markup changes only. Splitting a long JSX block into a local component is fine.
2. **The storefront is out of scope.** `src/app/(shop)/**` and its components (`orbit-hero`, `showcase`, `product-card`, `display`, etc.) must look exactly the same afterwards.
   - The colour tokens in `src/app/globals.css` (`--color-ivory`, `--color-ink`, `--color-stone-*`, …) are shared with the storefront.
   - So **scope every ERP token under the `.erp` wrapper class** (already on the root `<div className="erp …">` in `src/app/erp/(app)/layout.tsx`), and on the ERP login page.
   - Never edit the global `@theme` values.
3. **No invented data.** Every number, list and date on the new dashboard comes from data the app already queries or can query from existing Prisma models. If the reference shows something the ERP has no data for, map it to the closest real equivalent below, or leave it out. Never hard-code fake people, events or numbers.
4. **Accessibility.**
   - Contrast of at least 4.5:1 for text.
   - A visible focus ring on every interactive element.
   - An `aria-label` on icon-only buttons.
   - Honour `prefers-reduced-motion`.
5. Keep `npx tsc --noEmit`, `npx eslint src prisma` and `npx next build` passing after every phase. If you run `next build` while the dev server is running, restart the dev server afterwards, because the build overwrites `.next`.

## Visual language (from the reference)

| Token (scope: `.erp`) | Value | Use |
|---|---|---|
| `--erp-canvas` | `#e9e9f1` (lavender grey) | page background behind the app frame |
| `--erp-surface` | `#ffffff` | the app frame, cards, sidebar |
| `--erp-subtle` | `#f5f6fa` | inner panels, table header, hover rows |
| `--erp-line` | `#eceef4` | hairlines, card borders |
| `--erp-ink` | `#1d1f2c` | headings, primary text |
| `--erp-muted` | `#7b7f93` | secondary text, labels |
| `--erp-primary` | `#3b6ef6` (vivid blue) | hero card, active nav text, primary buttons, links |
| `--erp-primary-soft` | `#e8efff` | active nav pill, selected segmented tab, chips |
| `--erp-accent` | `#8b5cf6` (violet) | the "featured" quick tile, secondary ring segments |
| `--erp-success` | `#22c55e` | check-in style button, positive deltas, "present"/OK rings |
| `--erp-danger` | `#ef4444` | check-out style button, overdue, negative deltas |
| `--erp-warning` | `#f5b52e` | pending, partial rings |
| `--erp-info` | `#38bdf8` | info badges |

- **Font:** a clean geometric sans for everything. Use Plus Jakarta Sans, which is already loaded as `--font-inter`; apply it with `font-sans` inside `.erp`. Do not use the storefront's serif or display fonts anywhere in the ERP. Weights are 400, 500, 600 and 700. Numbers use `tabular-nums`.
- **Type scale:** 12 / 13 / 14 / 16 / 18 / 22 / 28. The big clock-style numerals on the hero card are 44px and bold, with lighter seconds (`opacity-60`).
- **Radius:** the app frame is `rounded-[28px]`, cards `rounded-3xl` (24px), quick tiles `rounded-[22px]`, inputs and buttons `rounded-xl`, pills `rounded-full`.
- **Elevation:** cards have a very soft shadow, `0 1px 2px rgb(20 20 40 / .04), 0 8px 24px -12px rgb(20 20 40 / .08)`, plus a 1px `--erp-line` border. There are no heavy drop shadows. The hero card gets a coloured glow: `0 20px 40px -18px rgb(59 110 246 / .55)`.
- **Spacing:** a 4px grid. Card padding is 24–28px. The gap between cards is 20px.
- **Icons:** lucide-react at 20–24px with a 1.6 stroke in tiles, and 18px in the nav. Monochrome `--erp-muted`, or `--erp-primary` when active.
- **Motion:** 150–200ms colour and shadow transitions. Tiles lift 2px on hover. Ring charts draw in once over 700ms. The hero progress bar fills on mount. Turn all of this off under reduced motion. Remove the leftover storefront-style animations from ERP pages (stagger, sheen, pop, `fade-up`); `src/app/globals.css` already has an "Inside the ERP" block, so update it.

## Phase 1: Tokens and base utilities (`src/app/globals.css`, scoped)

- Add a `.erp { … }` block defining the `--erp-*` variables above. Inside `.erp`, remap the utility colours the ERP already uses so existing pages pick the new look up automatically:
  - the `stone-*` scale → cool greys;
  - `gold-600` → `--erp-primary`;
  - `emerald` / `amber` / `red` → success / warning / danger.
  Do this with scoped CSS variable overrides, not by editing `@theme`.
- Rework the `@utility` classes the ERP uses, keeping their names so markup doesn't change:
  - **`btn`:** primary is solid blue; `btn-outline` is white with a line border; `btn-ghost`; `btn-danger`; `btn-success`. All 40px tall (`btn-sm` 32px), `rounded-xl`, 600 weight, with an icon gap of 8px.
  - **`input`, `select`, `textarea`:** 40px, `rounded-xl`, `--erp-subtle` fill, no visible border until focus, then a 2px blue ring.
  - **`field-label`:** 13px, 500 weight, `--erp-muted`, sentence case.
  - **`tbl`:**
    - header row on `--erp-subtle`, 12px 600 `--erp-muted`, rounded corners on the first and last header cells;
    - 52px rows with hairline dividers and a hover tint;
    - numbers right-aligned in `tabular-nums`;
    - a `tfoot` totals row in bold;
    - wrapped in a scroll container.
- **App frame:** the ERP root becomes a lavender `--erp-canvas` background with the whole app inside a white `rounded-[28px]` frame. The frame has a 16–24px margin on desktop and goes full-bleed with no radius on mobile.

## Phase 2: Component kit (`src/components/ui.tsx`, `src/components/erp/*`)

Restyle these and keep their props backward-compatible:

- **`PageHeader`:** breadcrumb, then the title (22px, 700), then the subtitle in muted text. Actions sit on the right. Optional tabs render as the **segmented pill control** from the reference's "My Tasks": `All / Pending / Done`, where the selected pill is `--erp-primary-soft` with blue text and the others are outlined.
- **`FilterBar`:** the same segmented pills, a search input with a leading icon, and a ghost "Reset" button.
- **`DataTable`:** sits inside a white card. Use the new `tbl` styling. The empty state is centred: a 40px icon in a soft circle, one line of text, and a primary action.
- **`Stat`:** a white card. The label is 13px muted and the value 28px bold. It takes an optional delta chip (green or red) and an optional 36px icon tile in a soft tint.
- **New `RingStat`:** the "My Attendance" / "My Leaves" donut card.
  - Pure SVG. Props: `segments: {value, color, label}[]`, `centerTitle`, `centerSub`.
  - A legend sits underneath, with dots and labels.
  - A small "5 days" style callout chip is optional.
- **New `QuickTile`:** a square `rounded-[22px]` tile with a centred icon and a 15px 600 label. Variants:
  - `default`: white with a line border;
  - `featured`: violet fill, white text and icon, like "Sickleave".
  It renders a `Link`, and lifts 2px on hover.
- **New `HeroCard`:** the blue timer card. Props: `eyebrowValue` (big numerals), `caption`, `action` (a dark-blue button inside the card), `progress` (0–1) and `icon`.
  - The large outline icon sits faint in the top-right at 15% opacity.
  - It has a white-on-blue progress bar.
- **New `MiniCalendar`:** a month grid with `‹ Month YYYY ›` navigation via a `?month=` search param.
  - Weekend columns are muted.
  - Days that have entries get a ring.
  - Below the grid is a list of `(day) title` rows; the first row is highlighted in `--erp-primary-soft`.
- **New `FeedList`:** collapsible sections ("EVENTS", "NEW JOINERS", "NEWS FEED" style), each a tinted header bar with uppercase 600 text, followed by rows of muted links.
- **`Badge`:** a soft pill with a dot. The tones are success / warning / danger / info / neutral, mapped from the existing `TONES` / `toneFor`.
- **`FormSection`, `Field`, `FormActions`, `KV`, `Stepper`, `EmptyState`, `Section`:** move them onto white `rounded-3xl` cards.
  - `Stepper` becomes numbered circles joined by a line: blue when done, ringed when current, grey when upcoming.
  - `FormActions` becomes a sticky white footer bar with a top hairline on long forms.
- **`action-form.tsx`:** show ok/error results as a toast in the bottom-right, in a white card with a green or red icon. Keep the inline message as a fallback for screen readers (`role="status"`).

## Phase 3: App shell (`src/app/erp/(app)/layout.tsx`, `src/components/erp-nav.tsx`)

The reference sidebar maps to the ERP like this:

- **Logo row:** a two-circle mark in blue and violet, then "Aurum ERP" in 20px 600. The row has a bottom hairline. Its height matches the top bar (≈72px).
- **Profile card** (centred):
  - a 96px rounded-2xl avatar showing the user's **initials** on a blue-to-violet gradient, since there are no photos;
  - name in 18px 700;
  - role in muted text, from `user.name` and `user.roleName`.
- **The CHECK-IN / CHECK-OUT pair** becomes two quick buttons in a bordered rounded card:
  - green **"Sale bill"** (→ icon, `/erp/vouchers/new?type=SALE`);
  - white **"Purchase"** with a red icon chip (← icon, `/erp/vouchers/new?type=PURCHASE`).
  Show each button only if the user has `vouchers.create`.
- **Nav:**
  - Keep the existing groups and permission filtering in `NAV`.
  - Each item is an 18px lucide icon (the `ICONS` map already exists) plus a 15px label.
  - The active item is a full-width `--erp-primary-soft` pill with blue icon and text.
  - Group headers are 12px uppercase muted and collapsible. Keep `<details>`, but restyle the chevron.
  - Keep the active-match logic, so `/erp/vouchers/new?type=SALE` highlights "Sale Bill", not "Vouchers".
- **Bottom of the sidebar:** a "Quick links" heading (bold, like the reference) linking to Tag Query, Reports and Daily Bhav, then the sign-out button.
- **Top bar** (white, bottom hairline, ≈72px), left to right:
  - `Good morning/afternoon/evening {firstName}!`, by server time in IST;
  - a live clock (a small client component that ticks every second and shows `hh:mm AM`);
  - the long date (`Sunday, 22 Oct 2023` format);
  - pushed to the right, a global search input that routes tag numbers to `/erp/tag-query?q=`, voucher numbers to `/erp/vouchers?q=` and names to `/erp/accounts?q=`;
  - today's **22K rate** chip from `currentRates()`;
  - a bell linking to `/erp/approvals` with a red count badge of pending approvals.
- **Mobile:** the sidebar becomes a slide-in drawer opened from a hamburger button in the top bar. The profile card and quick buttons stay at the top of the drawer.

## Phase 4: Dashboard (`src/app/erp/(app)/page.tsx`): the reference layout

Use a 3-column grid on desktop (`lg:grid-cols-[1.25fr_1fr_0.9fr]`), 1 column on mobile. Fill it with real data only:

1. **HeroCard: "Today's sales".**
   - Big numerals show today's sale total (the sum of today's SALE vouchers).
   - Caption: `₹X to go for today's target` if a target setting exists; otherwise `N bills · M items today`.
   - Progress: share of the target, or share of yesterday's total.
   - Action button: "New sale bill".
   - Icon: a clock or trending-up icon.
2. **Quick action grid** (4 × 2 QuickTiles, the first one `featured`): Sale Bill (featured, violet), Sales Order, Repairs, Exchange, Purchase, Tag Query, Reports, Daily Entry. Show each tile only if the user has the matching permission from `NAV`.
3. **"Pending approvals"**, replacing "My Tasks":
   - segmented `All / Pending / Done` tabs via a `?tab=` param;
   - checkbox-style rows with the title, requester and age; each row links to `/erp/approvals`;
   - a footer link "+ View all approvals".
4. **"Upcoming dates"** MiniCalendar, replacing "Events & Announcements":
   - Mark due dates from the models that already have them: sales-order delivery dates, repair promised dates, job-card due dates, PO expected dates. Use only date fields that actually exist; check `prisma/schema.prisma`.
   - The list under the grid shows that month's items as `(day) Sales order SO-0012 due`.
5. **FeedList**, under the calendar:
   - "RECENT ACTIVITY": the latest 5 audit-log entries;
   - "NEW STOCK": the latest tagged items;
   - "ORDERS": the latest online orders.
6. **RingStat "Stock health"**, replacing "My Attendance":
   - centre: % of tags verified in the last stock audit, or the in-stock share if there is no audit;
   - legend: In stock / Reserved / Sold.
7. **RingStat "Receivables"**, replacing "My Leaves":
   - centre: `₹X due`, `out of ₹Y billed`;
   - segments: Received (green) / Due (amber) / Overdue (red);
   - a callout chip with the overdue count.
8. **"Performance" card**, replacing "My Performance":
   - a segmented `This week / This month` switch via `?range=`;
   - a small inline-SVG bar or area chart of daily sales from existing voucher data, with no chart library;
   - the top 3 categories by value.

## Phase 5: Every other page, following one pattern

- **List pages** (vouchers, sales-orders, orders, purchase-orders, purchase-requests, products, designs, raw-materials, job-cards, inward, repairs, refunds, exchange, consignment, tag-stock, stock-audit, reorder, locations, accounts, account-groups, crm, users, roles, audit, reports, metal-rates, bank-reconciliation, approvals):
  1. `PageHeader` with segmented status tabs;
  2. a row of 3–4 `Stat` cards wherever the page already computes totals;
  3. `FilterBar`;
  4. `DataTable` in a card.
- **Detail pages** (`[id]` routes):
  - a header card with the title, a status Badge and actions on the right;
  - then a 2-column layout: `KV` cards on the left; action forms in white cards on the right (sticky on desktop);
  - full-width line, history and ledger tables below.
  - Stages (HO inward, designs, procurement, production) use the new `Stepper`.
- **Forms** (account-form, voucher-editor, settings, new-record pages):
  - group fields into `FormSection` cards, with at most 4 inputs per row on desktop and 1 on mobile;
  - `voucher-editor` becomes a clean spreadsheet grid inside a card, with fixed column widths, a sticky totals card on the right, and keyboard-friendly inputs;
  - `settings` gets a left anchor nav plus section cards.
- **CRM leads:** kanban columns become `--erp-subtle` rounded lanes holding white cards.
- **Login page** (`src/app/erp/login`): a centred white card on the lavender canvas, with the logo mark, title, inputs and a full-width blue button.
- **Print pages** (`/erp/print/*`) stay plain black on white A4. Only tidy their borders and fonts.
- Add `loading.tsx` skeletons (grey rounded blocks mirroring each card layout) and an `error.tsx` with a friendly retry card.

## Phase 6: Verify

1. Run `npx tsc --noEmit`, `npx eslint src prisma` and `npx next build`. All must pass.
2. Start the dev server via the preview tool and log in with the **seeded admin account** from `prisma/seed`.
3. Screenshot each of the following at **1440px** and **375px**, and fix any overflow, clipped text or contrast problems:
   - the dashboard;
   - the Sale Bill editor;
   - Tag Stock;
   - a sales-order detail page;
   - HO Inward with the stepper;
   - Settings;
   - one report;
   - the Approvals page;
   - the login page.
4. Functional smoke test, to prove the logic is unchanged:
   - post one sale voucher;
   - approve or reject one approval;
   - advance one inward step;
   - run one tag query.
   All of them must still work, with no server errors in the dev logs.
5. Open the storefront (`/`, `/shop`, one product page) and confirm it is visually unchanged.
6. Summarise what changed per phase, list any reference elements you mapped or omitted (and why), and do **not** commit or push until asked.
