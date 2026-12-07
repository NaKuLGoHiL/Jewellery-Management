# Prompt: "Maison" jewellery colour theme for the Aurum ERP

Paste everything below the line into a new session, run from the `jewellery-platform/` folder.

---

Re-theme the Aurum ERP (`/erp/**`) from its current blue/violet SaaS palette to a luxury jewellery-house palette called **Maison**:

- champagne gold for primary actions;
- deep emerald as the accent;
- onyx for hero surfaces;
- warm ivory paper for the canvas.

It should feel like the back office of a fine-jewellery atelier (think a Cartier or Tanishq boutique ledger), while staying a clear, fast working tool.

## Hard rules
- **Colour and type only.** Don't change layout, spacing, components, server actions, Prisma queries, form field `name`s, routes, permissions or print pages (`/erp/print/*`).
- **Storefront `(shop)` must look exactly the same.** All changes stay inside the `.erp` scope in `src/app/globals.css` and in ERP files. Badge colours are already driven by `.erp .badge[data-tone]`, so don't touch the storefront classes in `Badge`.
- **Contrast:** body text and button labels must reach WCAG AA (4.5:1). Large numbers and icons must reach 3:1. Write a small node script in the scratchpad that checks every text/background pair listed below and prints the ratios. Adjust any pair that fails before moving on.
- `npx tsc --noEmit`, `npx eslint src prisma` and `npx next build` must pass. After `next build`, run `rm -rf .next/dev .next/cache` and restart the dev server, because Turbopack otherwise serves stale CSS.
- Do not commit or push until asked.

## 1. Tokens (`src/app/globals.css`, the `.erp { … }` block)
Replace the `--erp-*` values:

| Token | New value | Role |
|---|---|---|
| `--erp-canvas` | `#F3EEE5` | warm ivory page background behind the frame |
| `--erp-surface` | `#FFFDF9` | cards, sidebar, header (paper white) |
| `--erp-subtle` | `#F8F4EC` | input fills, table header pill, kanban lanes |
| `--erp-line` | `#ECE4D6` | borders and dividers |
| `--erp-ink` | `#1E1A16` | headings and body text (onyx) |
| `--erp-muted` | `#756B5E` | secondary text (warm taupe) |
| `--erp-primary` | `#8A6A2F` | champagne gold: primary buttons, links, focus |
| `--erp-primary-strong` | `#6F5422` | hover/pressed state; text on `primary-soft` |
| `--erp-primary-soft` | `#F5ECD9` | active nav pill, selected segment, icon tiles |
| `--erp-accent` | `#1F5A4A` | deep emerald: the featured tile (was violet) |
| `--erp-accent-soft` | `#E3EFEA` | emerald tint |
| `--erp-success` | `#2E7D5B` | emerald green |
| `--erp-danger` | `#A8402F` | garnet |
| `--erp-warning` | `#B7801A` | amber, used as fill/dot only; use `#8A5E0F` for warning text |
| `--erp-info` | `#35607E` | sapphire |
| `--erp-shadow` | `0 1px 2px rgb(60 45 20 / 0.05), 0 10px 28px -14px rgb(60 45 20 / 0.12)` | warm, soft shadow |

Add three new tokens:
- `--erp-champagne: #E2C88F`: a highlight on dark surfaces.
- `--erp-onyx: #1E1A16`.
- `--erp-hero: linear-gradient(135deg, #1E1A16 0%, #2A2620 55%, #1F3D35 100%)`.

Remap the shared palette in the same block:
- **Gold scale**, which the old blue overrode: `gold-50 #FBF6EC`, `gold-100 #F5ECD9`, `gold-300 #DEC48E`, `gold-500 #A9853F`, `gold-600 #8A6A2F`, `gold-700 #6F5422`.
- **Stone scale** (warm neutrals): `50 #FAF8F4`, `100 #F4F0E9`, `200 #E9E2D6`, `300 #D8CEBE`, `400 #A99D8B`, `500 #857A6A`, `600 #675D50`, `700 #4D453B`, `800 #342F28`, `900 #231F1B`, `950 #161310`.
- **Other names:** `--color-watermark #F4EFE6`, `--color-stoneware #E9E2D6`, `--color-taupe #A99D8B`, `--color-sage` → success, `--color-terracotta` → danger.
- **Emerald, amber, red and blue utility scales**, so that badges and status chips read as gem tones (emerald, topaz, garnet, sapphire) rather than neon Tailwind colours. Keep each scale's lightness steps close to the originals so contrast holds.

Focus outline: 2px `--erp-primary` with a 2px offset.

## 2. Hardcoded colours to replace
These were found by grepping the ERP files. Replace each one with a token, and don't leave any blue or violet behind:

- `src/components/erp/workspace.tsx`
  - **HeroCard:**
    - background `bg-[var(--erp-primary)]` → `background: var(--erp-hero)`;
    - shadow `rgb(59_110_246/0.6)` → `rgb(30_26_22/0.45)`;
    - progress track `#1f47b8` → `rgb(255 255 255 / 0.12)`;
    - progress fill → a gradient from `--erp-champagne` to `#C9A45C`;
    - the value number in `--erp-champagne`;
    - the decorative chart line at 25% champagne opacity;
    - the action button `#183a99` → a champagne outline button with onyx text on hover.
  - **QuickTile:**
    - featured shadow `rgb(139_92_246/0.7)` → `rgb(31_90_74/0.55)`;
    - `#e6e8f0` → `--erp-line`.
  - **RingStat** and the **MiniCalendar** "today" dot: use the tokens.
- `src/app/erp/(app)/page.tsx`
  - The ring segment colours `#22c55e`, `#f5b52e`, `#ef4444`, `#8b5cf6` and `#38bdf8` become a gem set:
    - gold `#A9853F`, emerald `#2E7D5B`, garnet `#A8402F`, sapphire `#35607E`, taupe `#A99D8B`.
  - Map them by meaning:
    - in stock → emerald;
    - reserved / on approval → gold;
    - sold → sapphire;
    - issues → garnet.
  - In "Money position": receivable → emerald, payable → garnet, cash & bank → gold.
  - The Performance bars use the gold gradient, with today's bar in emerald.
- `src/app/erp/(app)/layout.tsx`
  - **Avatar:** gradient from `--erp-primary` to `--erp-accent` → onyx background with champagne initials and a 1px champagne ring. Shadow `rgb(59_110_246/0.7)` → a warm shadow.
  - **Logo mark:** the two overlapping circles become a champagne circle and an emerald circle; drop `mix-blend-multiply` if it looks muddy.
  - **Frame shadow** `rgb(20_20_40/0.25)` → `rgb(60_45_20/0.18)`.
  - **22K rate chip:** champagne-soft background, gold-strong text, gold dot.
  - **Bell count:** garnet.
  - **"Sale bill" / "Purchase" quick buttons:** emerald fill / garnet chip, not neon green/red.
- `src/components/erp/mobile-drawer.tsx`: the backdrop `#1d1f2c` → `rgb(30 26 22 / 0.45)`.
- `src/app/erp/login/page.tsx`
  - Use the onyx hero gradient as a full-bleed left panel on `lg` screens, with an italic serif "Aurum" wordmark and a thin champagne rule. Keep the existing ivory card on the right; on mobile, show only the card.
  - Card shadow → warm.
  - The submit button stays `btn-primary` (gold).
- `src/components/ui.tsx`: the leftover muted hexes `#7a5c6a`, `#4f6470`, `#f1ece8` and `#eef0f0` → tokens.

Afterwards, run `grep -rnE "#[0-9a-fA-F]{6}|rgb\(" src/app/erp src/components/erp src/components/erp-nav.tsx src/components/ui.tsx src/components/action-form.tsx` again, skipping print pages. Every remaining hit must be intentional.

## 3. Component tone
- **Buttons:**
  - `btn-primary`: gold fill, `#FFFDF9` text; hover `primary-strong`.
  - `btn-outline`: 1px `--erp-line`, onyx text; hover border gold.
  - `btn-danger`: garnet.
  - `btn-gold` behaves the same as primary.
  - Disabled: 50% opacity.
- **Active nav item:** a `primary-soft` pill with `primary-strong` text and icon, plus a 3px champagne bar on the left edge. Group headers in `stone-400`, uppercase, letter-spacing `0.12em`.
- **Segmented filters:** selected = `primary-soft` background with `primary-strong` text.
- **Tables:**
  - header pill `--erp-subtle`, header text `stone-500`;
  - row hover `#FBF7EF`;
  - links `--erp-primary`;
  - money columns in onyx with `tabular-nums`.
- **Badges** (`data-tone`): soft gem tints with a darker same-hue text and dot.
  - success: emerald on `#E6F1EB`;
  - warning: `#8A5E0F` on `#F8EDD5`;
  - danger: garnet on `#F6E4E0`;
  - info: sapphire on `#E3ECF2`;
  - neutral: `stone-600` on `stone-100`.
- **Toasts:** onyx background, ivory text, champagne left border; a garnet left border for errors.
- **Skeletons:** a warm shimmer from `#F4EFE6` to `#EDE6DA`.
- **Charts:** gold is the primary series and emerald the secondary. Never use more than 4 hues in one chart.

## 4. Type accent (small, optional, but recommended)
Inside `.erp`, the serif is currently remapped to Inter. Bring back `var(--font-display-face)` (Instrument Serif), but only for:
- the `PageHeader` title;
- the HeroCard value;
- the dashboard greeting;
- the login wordmark.

Everything else stays sans, including all table numbers, inputs, badges, buttons and nav. Size the serif slightly larger (+2px) because it runs small. Do it with a dedicated class such as `.erp .erp-display { font-family: var(--font-display-face) }`, not by undoing the font remap.

## 5. Verify
1. Run the contrast script and print a table of every pair from sections 1 and 3. All text pairs must be ≥ 4.5:1.
2. In the browser pane at 1440px, screenshot:
   - dashboard;
   - vouchers list;
   - sale voucher editor;
   - tag stock;
   - settings;
   - a detail page with a Stepper (inward);
   - CRM leads;
   - login.
   At 375px, screenshot the dashboard, the open drawer and login.
3. Confirm no blue or violet is left anywhere in the ERP. The `getComputedStyle` checks on `.btn-primary`, the active nav item and a `seg-on` should return gold values.
4. Confirm the storefront (`/`, `/shop`, one product page) is unchanged: the body background is `rgb(238, 235, 230)` and `--color-gold-600` on `:root` is still `#9a7b45`.
5. Run tsc, lint and build, then restart dev with a cleared cache. Report the results, and the swatch table of final values, without committing.
