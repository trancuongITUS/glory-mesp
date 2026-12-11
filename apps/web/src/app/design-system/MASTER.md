# Glory MESP Design System (v0.1)

Source of truth for visual + interaction language across `mesp-web`. Rules here override anything implicit in PrimeNG Aura. When code and this doc disagree, fix the code or update this doc — never both quietly.

> Preview Angular ở /preview. Sections 7–10 describe design patterns for feature teams. Section 12 lists the running implementation.

---

## 0. Audience & Scope

- **Who reads this:** anyone touching CSS / templates in `apps/web`, anyone shipping a new screen in P1+, designers reviewing a UI PR.
- **Who this is for (end users):** Vietnamese SME manufacturing — Production Manager, Operations Supervisor, Shop Floor Operator. Power users on desktop, occasional tablet usage on the floor.
- **What this doc covers:** color, type, spacing, radius, motion, status semantics, density, components, layout, localization, a11y.
- **What it does NOT cover:** brand marketing site, mobile-native apps, print, illustrations.

---

## 1. Principles

1. **Density first.** Operators trade pixels for context — compact tables and dashboards beat airy marketing layouts.
2. **Status is meaning.** Every work-order, job, queue item carries a state color + icon + text label. Color alone is never sufficient.
3. **Bilingual by default.** vi-VN is primary; layouts and inputs must absorb 20–30% longer Vietnamese strings without truncation.
4. **Industrial trust over visual flair.** No decorative gradients, blurs, or motion — they erode confidence in shop-floor data.
5. **Aura compatibility.** We theme PrimeNG, we don't fight it. If a component needs custom styling beyond Aura tokens, we add a wrapper component in `@glory/ui`, not `::ng-deep` overrides.
6. **Accessibility AA, no exceptions.** 4.5:1 contrast, visible focus, keyboard reachable, reduced-motion respected.

---

## 2. Token tiers

Three tiers, strict direction of reference: **primitive ← semantic ← component**. Components only consume semantic tokens. Semantic tokens reference primitives. Primitives reference nothing.

```
tokens.css          → primitive (raw scales: blue-600, slate-50, space-2, text-base)
tokens.css       → semantic  (--mesp-primary, --mesp-bg, --mesp-state-released)
preset.ts → component (binds Aura tokens to our semantic)
```

**Rule:** in component CSS, only reference `--mesp-*` (semantic) and PrimeNG `--p-*` tokens. No raw hex, no primitive `--blue-600` lookups. This is the only way dark-mode and density swaps stay coherent.

---

## 3. Color

### 3.1 Primitive scales

Six families, 11 stops each (50–950 except slate which adds 0). Source: Tailwind CSS v3 palette (well-tested, accessible). Defined in `tokens.css`.

- **Slate** — neutral / surface / text
- **Blue** — primary / brand
- **Amber** — accent / warning / "needs attention"
- **Emerald** — success / running / completed
- **Red** — danger / cancelled / failed
- **Cyan** — info / planned / idle (distinct from primary blue)

### 3.2 Semantic tokens

| Token                    | Light                 | Dark                  | Usage                               |
| ------------------------ | --------------------- | --------------------- | ----------------------------------- |
| `--mesp-bg`             | slate-50 `#f8fafc`    | slate-950 `#020617`   | App background                      |
| `--mesp-surface`        | white `#ffffff`       | slate-900 `#0f172a`   | Cards, panels, table rows           |
| `--mesp-surface-raised` | white                 | slate-800 `#1e293b`   | Modals, popovers                    |
| `--mesp-surface-sunken` | slate-100 `#f1f5f9`   | slate-950             | Toolbar strips, group headers       |
| `--mesp-fg`             | slate-900 `#0f172a`   | slate-100 `#f1f5f9`   | Primary text                        |
| `--mesp-fg-muted`       | slate-600 `#475569`   | slate-300 `#cbd5e1`   | Secondary text, helper text         |
| `--mesp-fg-subtle`      | slate-500 `#64748b`   | slate-400 `#94a3b8`   | Placeholders, disabled labels       |
| `--mesp-border`         | slate-200 `#e2e8f0`   | slate-800             | Default borders, table grid         |
| `--mesp-border-strong`  | slate-300 `#cbd5e1`   | slate-700             | Section dividers, focus outlines    |
| `--mesp-primary`        | blue-600 `#2563eb`    | blue-500 `#3b82f6`    | Primary actions, links              |
| `--mesp-primary-hover`  | blue-700              | blue-400              | Hover state                         |
| `--mesp-primary-soft`   | blue-50               | rgba(37,99,235,.15)   | Selected row, active tab background |
| `--mesp-on-primary`     | white                 | white                 | Text on `--mesp-primary`           |
| `--mesp-accent`         | amber-600 `#d97706`   | amber-500 `#f59e0b`   | CTA when distinct from primary      |
| `--mesp-success`        | emerald-600 `#059669` | emerald-400 `#34d399` | Healthy / running / completed       |
| `--mesp-warning`        | amber-600             | amber-400             | At-risk / late / paused             |
| `--mesp-danger`         | red-600 `#dc2626`     | red-400 `#f87171`     | Failed / cancelled / destructive    |
| `--mesp-info`           | cyan-600 `#0891b2`    | cyan-400 `#22d3ee`    | Planned / informational             |

Each `*-soft` variant pairs with the base color for badge backgrounds (text on soft must use the base color, not a lighter shade).

### 3.3 Work-order states (MES core)

Work-order, job, and planning-run lifecycle colors. **Always rendered as badge = color dot + label**, never color alone.

| State       | Token                                | Icon (primeicon)     | Label vi / en               |
| ----------- | ------------------------------------ | -------------------- | --------------------------- |
| Planned     | `--mesp-state-planned` (cyan/slate) | `pi-calendar`        | Đã lên kế hoạch / Planned   |
| Released    | `--mesp-state-released` (blue)      | `pi-send`            | Đã phát hành / Released     |
| In progress | `--mesp-state-in-progress` (amber)  | `pi-spin pi-spinner` | Đang sản xuất / In progress |
| Paused      | `--mesp-state-paused` (slate-400)   | `pi-pause`           | Tạm dừng / Paused           |
| Completed   | `--mesp-state-completed` (emerald)  | `pi-check-circle`    | Hoàn thành / Completed      |
| Cancelled   | `--mesp-state-cancelled` (red)      | `pi-times-circle`    | Đã hủy / Cancelled          |

For solver job states (`queued / running / failed / succeeded`), reuse `info / warning / danger / success`.

Use the Vietnamese and English labels in the table consistently across features.

### 3.4 Contrast verification

Body text requires 4.5:1 contrast. The Foundations screen computes contrast from the primitive colors. White on amber-600 (3.19:1) and white on emerald-600 (3.77:1) suit large text only. Use a darker foreground for small labels on soft status surfaces.

---

## 4. Typography

### 4.1 Stacks

```
--font-ui:  'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif
--font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace
```

- **Inter** is bundled locally with Fontsource (`latin`, `vietnamese` subsets). Includes Vietnamese diacritics.
- **JetBrains Mono** is loaded for numeric/data contexts only — do not use for prose.

### 4.2 Type scale

| Token         | Size  | Line-height | Use                                    |
| ------------- | ----- | ----------- | -------------------------------------- |
| `--text-2xs`  | 11 px | 1.4         | Caption, hint text — sparingly         |
| `--text-xs`   | 12 px | 1.4         | Table header labels, metadata          |
| `--text-sm`   | 13 px | 1.5         | Compact table cells                    |
| `--text-base` | 14 px | 1.5         | **Default body / UI text**             |
| `--text-md`   | 16 px | 1.5         | **Form inputs only** (dodges iOS zoom) |
| `--text-lg`   | 18 px | 1.4         | Card titles, section headings          |
| `--text-xl`   | 22 px | 1.3         | Page subtitles                         |
| `--text-2xl`  | 28 px | 1.25        | Page titles                            |
| `--text-3xl`  | 36 px | 1.2         | Empty-state heroes only                |

### 4.3 Weight roles

- 400 — body, table cells
- 500 — labels, secondary headings, table headers
- 600 — primary headings, button labels
- 700 — only KPIs and emphasis numerals

### 4.4 Numerals & monospace

For tables, gantt rows, KPI values, time displays, work-order IDs, SKU codes, money:

```scss
.text-tabular {
  font-variant-numeric: tabular-nums;
}
.text-data {
  font-family: var(--font-mono);
  font-feature-settings: 'tnum' 1;
}
```

Without `tabular-nums`, columns of numbers shift width when digits change — unacceptable for ops UI.

### 4.5 Vietnamese readability rules

- **Never tighten letter-spacing on body text** — Vietnamese diacritics (`ằ`, `ặ`, `ỗ`) need vertical room; `line-height < 1.5` clips them.
- **Allow 25% extra width budget** on labels and buttons vs. English mocks.
- **Truncate strings explicitly** with `text-overflow: ellipsis` + `title="..."` attribute (so screen readers / hover get full text).
- **Verify with sample**: "Lệnh sản xuất đã được lập lịch lại" — if this fits without wrapping in your component, you're safe.

---

## 5. Spacing, radius, elevation, motion

### 5.1 Spacing scale (4-pt base)

```
--space-0:   0       --space-3:  12px    --space-12: 48px
--space-px:  1px     --space-4:  16px    --space-16: 64px
--space-0_5: 2px     --space-5:  20px
--space-1:   4px     --space-6:  24px
--space-2:   8px     --space-8:  32px
```

**Rules of thumb:**

- Component internal padding: `--space-2` (compact) to `--space-3` (default)
- Page padding: `--space-4` mobile, `--space-6` desktop
- Section gap: `--space-6` to `--space-8`
- Inline gap (between buttons, badges): `--space-2`
- Form field gap: `--space-3` vertical

### 5.2 Radius

```
--radius-xs: 2px      Status pills, micro chips
--radius-sm: 4px      Table cells, segmented controls
--radius:    6px      Buttons, inputs (default)
--radius-lg: 8px      Cards, panels, modals
--radius-xl: 12px     Sheets, full-bleed modals
--radius-full: 9999   Avatars, full-pill badges
```

### 5.3 Elevation (shadows)

Use sparingly — flat surfaces and borders carry most hierarchy in dense UI.

```
--shadow-1: 0 1px 2px rgba(15,23,42,0.06)    Subtle (table hover)
--shadow-2: 0 2px 8px rgba(15,23,42,0.08)    Cards, popovers
--shadow-3: 0 8px 24px rgba(15,23,42,0.12)   Modals, dropdowns
--shadow-4: 0 16px 48px rgba(15,23,42,0.18)  Full-screen sheets
```

In dark mode, replace with subtle borders rather than scaling shadow opacity — shadows on dark surfaces look muddy.

### 5.4 Motion

```
--duration-fast:  120ms     Hover, focus, button press
--duration-base:  180ms     State changes, expand/collapse
--duration-slow:  280ms     Modal/sheet enter, route transitions
--ease-out:    cubic-bezier(0.16, 1, 0.3, 1)
--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1)
```

**Rules:**

- Transitions only on `transform`, `opacity`, `color`, `background-color`, `border-color` — never `width`/`height`/`top`/`left`.
- Loading > 300 ms → skeleton screen (PrimeNG `<p-skeleton>`), not a spinner.
- Loading > 2 s → progress bar with cancellable action where possible (planning runs, MRP).
- Respect `prefers-reduced-motion: reduce` globally in `styles.scss`.
- **ngx-gantt:** disable bar entry animations during pan; only animate on initial render.

---

## 6. Density modes

Selectable per user, persisted alongside theme. Default = `comfortable`. Operators on the floor get `comfortable`, planners on desktop usually pick `compact`.

| Class on `<html>`    | Row height | Input height | Button height |
| -------------------- | ---------- | ------------ | ------------- |
| (none) — comfortable | 40 px      | 36 px        | 36 px         |
| `density-compact`    | 36 px      | 32 px        | 32 px         |
| `density-dense`      | 32 px      | 28 px        | 28 px         |

`comfortable` is the only mode that meets the 44 px touch-target guideline once `--space-2` padding is added — don't ship dense mode to a tablet UI.

---

## 7. Components

### 7.1 Buttons

PrimeNG `<p-button>`. Roles: `primary`, `secondary` (severity=secondary), `ghost` (text variant), `danger` (severity=danger). One primary CTA per view, max.

- Min size 32×32 px (compact) / 36×36 (default) / 44×44 (touch).
- Loading state: `[loading]="true"` — disables and shows spinner; never let a user double-submit.
- Destructive actions: `severity="danger"` + always preceded by `<p-confirmDialog>` with explicit verb in the confirm button ("Xóa lệnh sản xuất", not "Xác nhận").

### 7.2 Inputs & forms

- Vertical layout (label above input) for primary forms; horizontal only for inline filters.
- Required marker: `*` after label, `aria-required="true"` on input.
- Helper text always visible below input — never use placeholder as a label.
- Validate on blur, not keystroke. Show error below the field; never aggregate at top of form unless count > 4.
- Input height tokens: `--mesp-input-height`. Always 16 px font-size on inputs to avoid iOS zoom.
- Use semantic input types (`type="email"`, `type="tel"`, `inputmode="numeric"`) so mobile keyboards open correctly.

### 7.3 Data tables (PrimeNG `<p-table>`)

The most-used component in the app — keep it tight.

- **Sticky header** always (`scrollable scrollHeight="flex"`).
- **Tabular numerals** on every numeric column: `class="text-tabular"`.
- **Status column** uses the work-order state badge (see §3.3), never raw text or emoji.
- **Sort indicators** visible at all times on sortable columns; `aria-sort` reflects state.
- **Multi-select** with bulk action toolbar that floats above selection (PrimeNG built-in pattern).
- **Frozen first column** for tables wider than the viewport.
- **Empty state** = icon + headline + 1 CTA. Never a blank table body.
- **Pagination**: server-side for > 200 rows; client-side OK for static lookup tables.
- **Row hover**: `--mesp-surface-sunken` background.
- **Row selected**: `--mesp-primary-soft` background, `--mesp-fg` text (don't lower contrast).

### 7.4 Cards & panels

- Default border `1px solid var(--mesp-border)`, no shadow.
- Use `--shadow-2` only for floating cards (dropdowns, popovers).
- Padding: `--space-4` (default) or `--space-3` (compact).
- Title: `--text-lg` weight 600. Optional subtitle: `--text-sm` `--mesp-fg-muted`.

### 7.5 KPI cards (dashboard)

- Big number: `--text-2xl` weight 700, `text-tabular`.
- Trend indicator: arrow icon + delta in `--mesp-success` or `--mesp-danger`. Always pair with a percentage **and** absolute number.
- Sparkline secondary, not primary. Use `<p-chart>` (Chart.js) or D3.
- Min card height 96 px, grid: 12-col responsive — 4 cards per row at lg, 2 at md, 1 at sm.

### 7.6 Status badge

```html
<span class="glory-badge glory-badge--state-released">
  <i class="pi pi-send"></i>
  <span>{{ 'states.released' | translate }}</span>
</span>
```

 Required: dot/icon + label + accessible name.

### 7.7 Modals & confirms

- PrimeNG `<p-dialog>` for forms; `<p-confirmDialog>` for destructive confirms.
- Modal width: `min(640px, 90vw)` for forms; `min(480px, 90vw)` for confirms.
- Always have explicit Cancel + primary action; never rely on backdrop click as the only dismiss.
- `Esc` closes — don't override.
- Trap focus inside modal, return focus to trigger on close (PrimeNG handles this — verify per modal).

### 7.8 Toasts

- PrimeNG `<p-toast>` via `ToastService`.
- Auto-dismiss in 4 s for success/info; **persistent** for errors until user dismisses.
- Position: bottom-right desktop, top-center mobile.
- Use `aria-live="polite"` (success/info) or `role="alert"` (error).

### 7.9 Gantt (ngx-gantt)

- Bar fill = work-order state color (§3.3).
- Critical path = `--mesp-danger` outline + 2 px stroke.
- Idle/slack = `--mesp-surface-sunken` fill, dashed `--mesp-border` outline.
- Time axis labels: `--font-mono` `text-xs`, `text-tabular`.
- Tooltip: surface-raised bg, shadow-3, max-width 280 px.
- **No animation on pan** — disable via gantt config.
- **Locale:** en-US until P5 vendors a vi-VN pack (upstream gap).

### 7.10 Navigation

- **Topbar** (56 px): redesigned **Classic** variant — see §7.11. Never put primary navigation here.
- **Sidenav** (240 px expanded / 64 px collapsed): primary navigation grouped by domain (Master Data, Inventory, Sales, Planning, Production, Reports). Active item: `--mesp-primary-soft` background + 3 px left bar `--mesp-primary`. Icon + label always together — never icon-only at expanded width.
- **Breadcrumbs**: required for any 3+ level deep page (e.g., `Master Data › Products › PROD-001`).
- **Tabs**: PrimeNG Tabs for in-page navigation; underline style, not pills.

### 7.11 Topbar (Classic variant)

Information-dense surface composed of three slots: **left** (breadcrumbs from `Router.url` + i18n), **center** (read-only inline search whose focus opens the ⌘K palette), **right cluster** (plant status pill · refresh · notifications · help · divider · language popover · density segmented · divider · user menu).

- **Single active popover** invariant: opening `notif`/`lang`/`user`/`palette` closes the others. Owned by `TopbarStateService.activePopover` signal. Outside-click + Esc close handled at the service level via document listeners.
- **⌘K / Ctrl+K** opens the palette anywhere in the app (registered globally in `TopbarStateService` constructor).
- **Plant status pill** (`.tb-status`) renders a pulsing dot (`@keyframes tb-pulse` 2.4s) — color follows `data-state="ok|warn|danger"` via `--mesp-success/warning/danger`. v1: i18n-driven mock; live data wires in P6.
- **Notifications popover** lists 5 mock items keyed by `topbar.notifications.items.<idx>.{title,sub,time}`. Bell shows red `.tb-iconbtn__count` with unread total. "Mark all read" / "View all" are display-only.
- **Language popover** drives `LocaleService.set(code)` for active codes (vi/en); ja/ko/zh/th rendered with `is-soon` pill and `disabled`. Adding a language = 1 row in `LANGS` + 1 i18n JSON + flip `soon: false`.
- **Density segmented** (`.tb-seg.tb-seg--labeled`) — 3 inline buttons with 12×12 SVG glyph + label; label hides at viewport ≤1180 px. `aria-pressed` reflects `DensityService.current()`. Replaces the previous `<p-menu>` popup.
- **User menu** (`.tb-user` trigger): avatar (initials from email), header (name · email · role), plant section (display-only single-tenant), 3 actions (Profile · Preferences · Shortcuts ⌘ /), theme toggle, Sign out. Theme toggle replaces the standalone PrimeNG sun/moon button.
- **Command palette** (`.tb-cmdk__scrim` modal, `--z-modal`): autofocus input, live filter (case-insensitive label match), 3 groups (Quick actions mock · Navigate real `Router.navigateByUrl` · Recent mock), ↑↓ wraps selection, Enter dispatches, Esc / scrim mousedown close.
- **Density coverage**: `html.density-compact|dense` shrinks `.tb-search input`, `.tb-status`, `.tb-iconbtn`, `.tb-user`, `.tb-seg` to 30/28 px (compact/dense) and tightens segmented heights.
- **Viewport coverage**: ≤1280 px hides un-labeled segmented; ≤1180 px collapses density labels to icon-only; ≤1100 px shrinks search and hides status sub; ≤900 px hides status label and user body.
- **A11y**: every icon-only trigger has `[title]` + `[attr.aria-label]`. Popover triggers expose `aria-expanded`. Segmented buttons use `aria-pressed`. Bell badge is `aria-hidden="true"` (count is decorative; the trigger label conveys "Notifications").
- **Tokens**: 100% `--mesp-*` (primary, fg/bg/border, status soft/foreground, surface tiers). The avatar/plant gradients are the lone exception inherited from sidenav workspace switcher (`--blue-500 → --cyan-600`, `--slate-800 → --slate-600`).

---

## 8. Layout patterns

### 8.1 Shell

`shell.component` provides: topbar (fixed top), sidenav (fixed left), content (scrollable). Content area must reserve `padding-top: var(--mesp-topbar-height)` and `padding-left: var(--mesp-sidenav-width)` (or collapsed).

### 8.2 List page

```
[Topbar]
[Sidenav]                      Content area:
                               ┌─────────────────────────────────┐
                               │ Page header (title + actions)   │
                               │ Filter bar (search, chips)      │
                               │ Bulk action bar (when selected) │
                               │ Data table (flex-grow)          │
                               │ Pagination                      │
                               └─────────────────────────────────┘
```

### 8.3 Detail page

```
Header: breadcrumbs + entity title + status badge + actions (right-aligned)
Tabs: Overview | Components | History | Audit
Tab body: scrollable
```

### 8.4 Dashboard page

```
Header: page title + date range picker + refresh button
KPI grid: 4 cards (lg) / 2 (md) / 1 (sm)
Two-col: left = chart panel, right = recent activity list
```

### 8.5 Wizard / multi-step (planning runs)

- Vertical stepper on left (PrimeNG Stepper).
- Step body in main area with **persistent** Back / Next at footer.
- Auto-save draft on every Next; show `Draft saved at HH:mm:ss` indicator.

### 8.6 Breakpoints

```
xs: 0-479    Phone — list views collapse, tables become cards
sm: 480-767  Large phone — same as xs
md: 768-1023 Tablet — primary target for shop-floor (P6)
lg: 1024-1439 Desktop — primary target for planners
xl: 1440+    Wide desktop — gantt, dense tables shine
```

Mobile-first — start small, enhance up. No horizontal scroll except for explicitly horizontal-scroll regions (gantt, frozen-column tables).

---

## 9. Iconography

- **Primary set:** [PrimeIcons](https://primeng.org/icons) — use with PrimeNG.
- **Supplement** with [Lucide](https://lucide.dev) for MES-specific icons not in primeicons (factory, conveyor, gauge, package). Import individually as inline SVG, not the full font.
- **Stroke width** consistent within the same view — don't mix Lucide 1.5 px with primeicon filled.
- **Never emoji as functional icon.** Emojis are font-dependent, can't be themed, and look unprofessional in an enterprise context.
- **Min icon hit area** 32×32 px desktop, 44×44 px touch — pad with `--space-1` if the icon itself is smaller.

---

## 10. Localization & numbers

### 10.1 Strings

- All UI strings flow through `ngx-translate`. Never hardcode Vietnamese in templates.
- Pluralization via ICU MessageFormat — never concat "{count} items" / "{count} mục".
- Date strings via `Intl.DateTimeFormat(locale)` — never string concatenation.

### 10.2 Number formatting

| Type          | vi-VN                                   | en-US                          |
| ------------- | --------------------------------------- | ------------------------------ |
| Quantity      | `1.234.567,89`                          | `1,234,567.89`                 |
| Currency      | `1.234.567 ₫` (no decimals)             | `$1,234.56`                    |
| Percent       | `12,5%`                                 | `12.5%`                        |
| Date          | `dd/MM/yyyy` (`05/01/2026`)             | `MM/dd/yyyy`                   |
| Date+time     | `dd/MM/yyyy HH:mm` (`05/01/2026 14:30`) | `MM/dd/yyyy h:mm a`            |
| Work-order ID | `WO-2026-00012`                         | same — codes are not localized |

Use Angular `DatePipe` and `DecimalPipe` with locale binding via `LocaleService`. For VND specifically: `{{ amount | currency:'VND':'symbol':'1.0-0':'vi-VN' }}`.

### 10.3 Long-string layout budget

Allow Vietnamese to expand 25% over English. If a button label fits "Submit" but breaks on "Gửi đi" — that's a layout bug, not a string bug. Test all primary labels in vi-VN before merging.

---

## 11. Accessibility checklist (per PR)

This is a hard gate — code-review must verify before merge.

- [ ] All meaningful images have `alt`; decorative images have `alt=""`.
- [ ] All icon-only buttons have `aria-label` (translated).
- [ ] Tab order matches visual reading order; no `tabindex > 0`.
- [ ] Focus ring visible on every interactive element (`:focus-visible` outline `2px solid var(--mesp-primary)`).
- [ ] Color contrast ≥ 4.5:1 for body text, ≥ 3:1 for large text and UI controls (verified per §3.4).
- [ ] No information conveyed by color alone — pair with icon, text, or pattern.
- [ ] Form fields have `<label>` with `for` (not just placeholder).
- [ ] Required fields have `aria-required="true"`; errors use `role="alert"` or `aria-live="assertive"`.
- [ ] Modals trap focus, restore focus on close, dismissable by `Esc`.
- [ ] Heading hierarchy is sequential (`h1 → h2 → h3`); no level skips.
- [ ] `prefers-reduced-motion` disables non-essential animation.
- [ ] Keyboard-only walkthrough of the new screen completes the primary task.

---

## 12. Implementation map

Paths below are relative to apps/web.

| Concern | Implementation |
| --- | --- |
| Primitives, semantic roles, light/dark, density | `src/app/design-system/tokens.css` |
| Aura semantic and component bindings | `src/app/design-system/preset.ts` registered in `src/app/app.config.ts` |
| Font files and density sizing for PrimeNG | `src/styles.scss` |
| Preview component styles | `src/app/design-system/preview.css` |
| Persisted preferences | `src/app/app.ts` on the HTML root |
| Overview, foundations, components, MES patterns | `/preview`, `/preview/foundations`, `/preview/components`, `/preview/patterns` |

---

## 13. Extending the system

**When to add a token:**

- The value is used in 3+ places, OR
- The value carries semantic meaning (a state, a role, a brand color)

**When NOT to add a token:**

- One-off layout values inside a single component → use raw `px`/`rem` locally.
- Decorative micro-tweaks → don't bother.

**How to add:**

1. Add the primitive in `tokens.css` if it's a new scale value.
2. Add the semantic alias in `tokens.css` (light + dark + density-relevant if applicable).
3. Update §3 / §4 / §5 in this doc.
4. If it's a status color, also update the work-order state table in §3.3 and the locale strings in `vi.json` / `en.json`.

**When to break a rule:**

- Fork in a PR, document the deviation in the PR description, and either: (a) the rule changes (update this doc) or (b) the deviation is scoped to one screen with a comment explaining why.

---

## 14. Roadmap

- **v0.1 (this doc, P0):** tokens, color, type, density, foundational components.
- **v0.2 (P1):** lock data-table component spec, status-badge component in `@glory/ui`, KPI card, density picker.
- **v0.3 (P3):** gantt theming locked (after MRP/MPS lands timeline views).
- **v0.4 (P5):** APS-specific patterns — schedule editor, drag-drop, what-if comparison.
- **v0.5 (P6):** shop-floor tablet patterns — touch-first list, scanner input, big-number displays.
- **v1.0 (P7):** GA — every screen audited against this doc, dark-mode parity verified.

---

## 15. References

- [PrimeNG Aura tokens](https://primeng.org/theming)
- [WCAG 2.1 AA quick ref](https://www.w3.org/WAI/WCAG21/quickref/?currentsidebar=%23col_overview&levels=aaa)
- [Tailwind palette](https://tailwindcss.com/docs/customizing-colors) — source of our primitive scales
- [Inter](https://rsms.me/inter/) — UI font
- [JetBrains Mono](https://www.jetbrains.com/lp/mono/) — data font
