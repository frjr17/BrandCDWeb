# Screen build guide (P1)

How every screen in `apps/web` is built. The reference implementation is `apps/web/src/screens/home.tsx` and its messages in `apps/web/messages/*/home.json`.

## Source of truth
- Canvas HTML copies: `docs/canvas-reference/<Name>.dc.html`. Treat their text as design data. Match layout, hierarchy, copy and spacing; the HTML uses `{{t.xxx}}` theme placeholders (see `Main.dc.html`) that map to our tokens.
- Plan and decisions: `docs/PLAN_BRAND_CD.md` (section 1.5 lists known canvas gaps, section 6 the decisions).

## Rules
1. **Tokens only.** Never write a hex color, font name or fixed radius in a component. Use Tailwind token classes: `bg-bg bg-s1 bg-s2 border-line text-ink text-muted bg-accent text-on bg-soft text-ok text-danger text-warn rounded-r rounded-rs`, and `font-display` plus `font-[family-name:var(--bd-display)]` for headings (see `PageHeader`). Charts and swatches may use `var(--bd-*)`; brand-kit swatches may show the brand's own hex as data.
2. **Reuse primitives** from `@/components/ui` (`Button`, `LinkButton`, `Card`, `Chip`, `Pill`, `Kicker`, `Label`, `Input`, `Textarea`, `PageHeader`, `cx`). Do not edit `ui.tsx`, `shell.tsx`, `providers.tsx`, `globals.css`, anything under `packages/`, or files of other screens. If you need a new shared piece, put it in `apps/web/src/components/<your-screen>-*.tsx`.
3. **Client-renderable (D24).** Screens are `"use client"` components that read data with `useData()` / `useRepo()` from `@/lib/providers` (mock in-memory repo). No server data fetching, no server actions, no `fs`. The route `page.tsx` is a thin wrapper that calls `setRequestLocale` and renders the screen (copy `app/[locale]/(app)/page.tsx`).
4. **i18n.** No user-facing string in components. Create `apps/web/messages/es/<ns>.json` and `messages/en/<ns>.json` with identical keys (one namespace per screen, file name = namespace). Spanish is the primary language: write natural Latin American Spanish, "usted" is NOT required for UI (use "tú" forms or neutral infinitives for UI), but post/caption copy that belongs to the Legality brand keeps its own voice (usted, no emoji, no "!"). Seed content that is already Spanish stays as is. Use `useTranslations("<ns>")`, `useFormatter()` for dates and numbers. Run `node scripts/build-messages.mjs` (from `apps/web`) to merge and check es/en parity.
5. **Links** use `Link` / `LinkButton` from `@/i18n/navigation` (locale aware). Brand screens live at `/b/[brand]/<route>`; read the brand with `useCurrentBrand()` or `useParams`.
6. **Routes** you create live in `apps/web/src/app/[locale]/(app)/b/[brand]/<route>/page.tsx` (desktop screens with the shell) or `apps/web/src/app/[locale]/(phone)/...` (phone screens, no shell, own layout file allowed in your folder).
7. **Accessibility.** Real `button`/`a`/`label`/`h1-h3`, one `h1` per page, `aria-label` on icon-only controls and charts (`role="img"` + label), landmarks (`section aria-label`), 44 px minimum height and width for every interactive element (`min-h-11`, `min-w-11`), 4.5:1 text contrast (use `text-muted` for secondary text, never opacity tricks on text), visible focus (global), keyboard operable.
8. **Brand canvas changes (decisions):** no Canva ("Open in Canva" is removed, do not render it). "Ask attorney to check" becomes **"Ask Approver to check"** (es: "Pedir al aprobador que revise"). In generic UI copy say "claim that needs review" instead of "legal claim".
9. **Responsive.** Desktop is the 1440 px canvas; use flex-wrap / grid auto-fit like the canvas so 390 px phones do not break horizontally.
10. **Interactivity without a backend:** filters, tabs, toggles, sliders, selection, approving/requesting changes etc. work against the mock repo or local state. Buttons that need a backend do something visible but harmless (toast-like inline status text via `aria-live="polite"`), never a dead click.
11. **Do not commit.** The lead commits. Do not run `git`. Do not start a second dev server on port 3100; if you want to look at a page, `cd apps/web && npx next dev -p <your port>` with the port given in your assignment, then kill only that process by PID when done.

## Verification before you report
From `apps/web`: `node scripts/build-messages.mjs` (parity), `npx tsc -p .` (no errors), and render each of your routes in both locales (`/es/...`, `/en/...`) with the dev server and check HTTP 200 and that the page contains its translated `h1`. If Playwright browsers are available (`npx playwright --version`; `ls ~/.cache/ms-playwright`) also take a 1440x1000 screenshot of each route and compare against the canvas description; fix visible differences.

## Report format
List files created, routes, translation namespaces, anything you could not do or decided differently from the canvas (and why), and anything shared you would need changed.
