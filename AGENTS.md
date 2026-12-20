# Brand CD: agent and developer guide

AI-first social media manager for agencies with several brands. Loop: idea → AI proposals → AI video/post editing → client approval → scheduling/publishing → inbox → insights → Pulse trends → ideas.

## Read first
- `docs/PLAN_BRAND_CD.md`: phases, decisions table and decision log (section 6), status (section 7).
- `docs/SCREEN_BUILD_GUIDE.md`: how screens are built. `docs/canvas-reference/`: copies of the design canvas.
- `docs/VALIDATION.md`: what was verified per phase and what was not.

## Layout
- `apps/web`: Next.js 16 (App Router) + Tailwind v4 + next-intl. Screens in `src/screens`, routes in `src/app/[locale]`, messages in `messages/{es,en}/<ns>.json`.
- `apps/worker`: FFmpeg/Whisper pipeline (EDL render, silence cut, transcription). Runs on Cloud Run and later inside the desktop app.
- `apps/desktop`: Tauri wrapper for Linux (P8, scaffold; needs Rust to build).
- `packages/tokens` (brand kit → CSS variables, 4.5:1 guard), `packages/domain` (types, seed, rules check, post state machine, repo, jobs), `packages/edl` (EDL schema and the ffmpeg argument builder shared by the worker, the web and the desktop guard), `packages/adapters` (publish/inbox/insights/Pulse interfaces + mocks), `packages/ai` (Claude/OpenAI/Google behind `LLMProvider`).
- `.github/workflows`: CI only. App code never lives there.

## Commands (from repo root)
`npm install`, `npm run dev` (http://localhost:3000/es), `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e` (Playwright, mock mode; needs `npx playwright install chromium`), `npm run test:rules` (Firestore and Storage rules, server logic and the worker queue on the emulators; needs Java 21), `npm run e2e:live` (a person's journey against the Auth, Firestore and Storage emulators), `cargo test` in `apps/desktop` (render guard).
`apps/web`: `node scripts/build-messages.mjs` merges and checks es/en parity (runs automatically before dev/build/test).

## Rules
- Nothing is published without a current approval (`canPublish` in `packages/domain/src/post-state.ts`). Every publish path must call it.
- Claims are `bcd_role` and `bcd_brands` (shared Firebase project). Only the server writes claims, AI counters, trends, alerts and jobs; staff never approve (`staffMayWrite` in the rules). Server routes use `requireMember` and `guarded` from `src/lib/server-auth.ts`.
- The desktop app runs ffmpeg only through the allow-list in `apps/desktop/render-guard`; if you change `buildArgs`, regenerate the contract fixture (`UPDATE_FIXTURE=1`).
- Brand-adaptive UI: components use token classes only (`bg-bg text-ink bg-accent rounded-r` ...), never hex or font names. New brand = new `BrandKitInput`; `deriveTheme` repairs contrast.
- UI must stay client-renderable (Tauri, D24): screens are client components reading `useData()`; no server-only data in UI.
- No user-facing strings in components. Spanish first, English second, same keys.
- No Canva integration (decision D14). "Ask Approver to check" is the generic review request (D15).
- Integrations are mock only (D16). Keep new ones behind interfaces in `packages/adapters`.
- Accessibility: real buttons/links/labels, 4.5:1 text, 44 px targets.
- Never commit secrets; document every key in `.env.example`.
- Commit rules: gitmoji + type subject, one sentence, atomic, no AI attribution, author is the user. Do not push, tag or deploy.
- Docs dates: MM-DD-YYYY.
