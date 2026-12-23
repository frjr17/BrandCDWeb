# Plan: Brand CD

Status: **Decisions answered 12-19-2026. Building P1 to P8 (range requested).**
Last updated: 12-19-2026

Brand CD is an AI-first social media manager for agencies that run several brands. One app covers the loop:
idea → AI proposals → AI video/post editing → client approval → scheduling/publishing → inbox → insights → trends (Pulse) → back to ideas.

Source of truth for the design: Claude design canvas `410a7a88-9c9c-4bc1-859e-9a34e6bb72c4` (version `1797705133-e503`, read 12-19-2026; updated to version `1798059637-f990` on 12-23-2026, copied to `docs/canvas-reference/`).
Logo SVGs are already saved in `public/brand/` (lockup and wordmark, dark and light, plus `app-icon.svg`).

---

## 1. What the canvas contains

### 1.1 Screens (16 files, 17 artboards counting the Main brand variant)

| # | File | Route (proposed) | Purpose | Interactive bits in the design |
|---|------|------------------|---------|-------------------------------|
| 1 | `Main.dc.html` | `/[brand]/ideas` | Ideas inbox (mine + AI) and 3 AI proposals for the selected idea | `brand` theme prop (`brandcd` / `legality`); idea filter chips; Regenerate; Upload footage; Generate draft; Tweak brief |
| 2 | `Studio.dc.html` | `/[brand]/studio/[postId]` | AI video editor: media bin (Footage / Brand / Music), 9:16 preview, AI edit panel, 4-track timeline | Play, aspect ratio 9:16 / 4:5 / 1:1, style presets, pacing slider, "Tell the AI what to change" + Re-cut |
| 3 | `Calendar.dc.html` | `/[brand]/calendar` | Approval queue + week calendar (Week / Month / List) | Approve + schedule, Request changes, Auto-fill best times, week navigation, gap suggestions |
| 4 | `Insights.dc.html` | `/[brand]/insights` | KPIs, reach by week, by network, top posts, "what this means for next month" | 7 / 30 / 90 d range, Export report, Turn into 3 ideas, Reply to open comments |
| 5 | `BrandMode.dc.html` | same as #1 with Legality kit | Ideas screen re-skinned (verde, gold, Cormorant + Montserrat, 0 px corners) | It only imports `Main` with `brand="legality"` |
| 6 | `Home.dc.html` | `/` | Agency home: needs-attention cards, brand cards, team and roles | Switch brand, Add a brand, Invite |
| 7 | `BrandKit.dc.html` | `/[brand]/brand-kit` | Source guide, colors, type, logos, voice rules (ALWAYS / NEVER / REQUIRED), post templates | Upload brand guide, Read again, Add a rule, "Use brand look in workspace" |
| 8 | `Plan.dc.html` | `/[brand]/plan` | Monthly content plan: topic shares, posting rhythm per network, campaigns on a 4-week timeline | Edit topics, "Let the AI fill the month", Add a campaign |
| 9 | `Inbox.dc.html` | `/[brand]/inbox` | Comments + DMs, 3-column (list, thread with AI replies, person card) | Filters (All / Possible clients / Comments / DMs), pick suggested reply, send, create consultation request, save as idea |
| 10 | `Publish.dc.html` | `/[brand]/publish/[postId]` | Per-network preview, cover, caption, hashtags, first comment, alt text, brand-rules line, publish log | Network tabs, Schedule all 3, Reconnect + retry |
| 11 | `Carousel.dc.html` | `/[brand]/carousel/[postId]` | Slide strip, slide canvas, edit panel, AI quick actions | Edit myth/fact, Shorter, English version, Add photo slide, Apply style to all, Open in Canva |
| 12 | `States.dc.html` | (components, shown in context) | Empty (new brand onboarding), AI working (progress), connection error, brand-rules + legal-claim check | Connect, Reconnect, Fix caption with AI, Ask attorney to check |
| 13 | `Pulse.dc.html` | `/[brand]/pulse` | Trend radar with fit score per brand; scope Panamá / Latin America / World; types News, Topics, Sounds, Styles, Formats; alerts; hidden items | Turn into an idea, Draft a reel now, Show anyway, alert settings |
| 14 | `ApproveMobile.dc.html` | `/a/[token]` | Client approval on a phone (Spanish), timestamped comment, Approve / Request changes | Play, scrub with comment marker, comment at time, approve |
| 15 | `Record.dc.html` | `/r/[token]` | Phone recorder with teleprompter and shot checklist; uploads straight to Studio | Teleprompter speed, record, shot list |
| 16 | `LogoFinal.dc.html` | (assets only) | Final logo and construction ("brand" with a d that is also a c) | None |

Shared chrome on every desktop screen: left nav (logo, brand switcher, 9 links: Home, Pulse, Ideas, Plan, Studio, Calendar, Inbox, Insights, Brand kit) and, on Ideas only, a "Connected accounts" footer (IG, TT, LI, FB).

### 1.2 Components to build (shared, token-driven)

AppShell and SideNav, BrandSwitcher (including "All brands"), Button (primary / secondary / ghost), Chip and Pill, Card, Badge (kind, status), Tabs and SegmentedControl, FormField (input, textarea, range, label), IdeaCard, ProposalCard, NeedsAttentionCard, BrandCard, TeamRoleRow, TrendCard with FitScore and Sparkline, StatTile, BarChart (reach), DataTable, TopPostRow, ApprovalCard, WeekGrid and PostChip, NetworkPreview (IG / TT / FB / LI frames), PublishLogRow, ConversationList and MessageThread and SuggestedReply and PersonCard, MediaBin, PhoneFrame/VideoPreview, Timeline (ruler plus tracks), SlideStrip and SlideCanvas, ColorSwatch, TypeSpecimen, LogoSlot, RuleList (ALWAYS / NEVER / REQUIRED), TemplateTile, ChecklistStep, ProgressList, ComplianceCheckList, ConnectionErrorBanner, TopicShareBar, CampaignTimeline, TeleprompterOverlay, EmptyState.

### 1.3 Design tokens

Two themes in `Main.dc.html` (token names from the canvas):

| Token | Brand CD (default) | Legality Panamá |
|-------|--------------------|-----------------|
| `bg` | `#0B0B0C` | `#0A202A` |
| `s1` (surface) | `#141416` | `#151F25` |
| `s2` (raised) | `#1C1C1F` | `#1D2B33` |
| `line` | `#2C2C30` | `rgba(255,255,255,.18)` |
| `ink` | `#F4F2EE` | `#FFFFFF` |
| `muted` | `#A6A39D` | `#C4C4C4` |
| `accent` | `#FF6A3D` | `#E29F25` |
| `on` (text on accent) | `#0B0B0C` | `#0A202A` |
| `soft` (accent tint) | `rgba(255,106,61,.12)` | `rgba(226,159,37,.12)` |
| `display` font | Instrument Serif, weight 400 | Cormorant Garamond, weight 500 |
| `body` font | Inter Tight | Montserrat |
| `r` / `rs` (radius) | 12 px / 8 px | 0 / 0 |

Other values seen on the canvas (used as raw hex, to become tokens): status green `#7FD1A8` (approved/live), grays `#4A4A50` and `#3A3A40` (disabled, tracks), `#757575` (Legality "Plata" border), brand-on-light orange `#E04E22` (logo on light). Type scale seen: 44 / 22 / 18 / 16 / 14 / 13 / 12 / 11 px; label style is 11-12 px uppercase with letter spacing .06-.12em; breakpoints are fluid (flex-wrap with 232 px nav, 320 px and 560 px columns), artboard 1440 px.

Token system plan: CSS variables on `[data-brand]`, a `BrandKit → tokens` function (colors, fonts, radius) that also derives `soft`, `on` and `line` and **checks contrast (4.5:1)** so a bad kit can't break the UI (falls back and warns in Brand kit).

### 1.4 Data found in the canvas (seed copy)

- **Brands:** Legality Panamá (LP; IG, TT, LI, FB; verde `#0A202A`, blanco, plata `#757575 → #C4C4C4`, oro; Cormorant Garamond + Montserrat; rules: "usted", no emoji or exclamation marks, no promised outcomes, verb-first CTAs, no prices in public comments; required notes "Availability depends on current regulations and each case." and "Informational content, not legal advice."), AlDía (IG, FB; Instagram connection expired; 2 posts on hold; 0 approvals; last post 4 days ago; empty-state onboarding with 2 of 4 accounts connected), Pocket Ledger (IG, TT; no posts in 9 days; AI drafted 2 restart ideas).
- **Team:** You (Owner, all brands), [Video editor] (Editor, all brands), Legality client (Approver, Legality only), AlDía client (Approver, AlDía only).
- **Ideas (Legality):** "Visa de Pensionado: 3 mitos" (AI, client questions), "¿Puedo invertir en Panamá sin vivir aquí?" (voice note 0:48), "3 errores al abrir una sociedad anónima" (AI, evergreen), "Detrás de cámaras: cómo preparamos un expediente" (4 clips).
- **Proposals for the first idea:** Reel 45 s face-on; Carousel 7 slides faceless; Text post + 1 image for LinkedIn.
- **Studio:** footage bin (Toma a cámara 2:14, B-roll oficina 0:38, B-roll documentos 0:22, B-roll skyline 0:41), AI edit settings, timeline tracks Video (Hook, Mito 1-3, Outro), B-roll, Captions, Music.
- **Calendar:** week of Dec 21-27, 2026 with 7 scheduled items and one gap; 3 posts waiting for approval.
- **Pulse:** 14 items, 1 featured (Pensionado rules, fit 94) + Topic 88, Format 90, Sound 72, Style 85; 9 hidden by brand kit; alerts config; sources list.
- **Plan:** January 2027 topic shares 40 / 25 / 20 / 15; rhythm IG 3, TT 3, LI 2, FB 3 per week; 3 campaigns; goal 30 consult requests.
- **Inbox:** 18 waiting; 4 threads (@maria.retiro, Carlos M., @juanpa.co, Facebook thank-yous); suggested replies; lead flags.
- **Insights:** reach 48.2k, engagement 4.7%, +612 followers, 23 consult requests; weekly reach series (8 weeks); network table; top 3 posts.
- **Publish:** per-network previews with warnings, caption, hashtags, first comment, alt text, publish log (live / processing / failed).

### 1.5 Gaps and inconsistencies in the canvas (need a decision or a fix in the build)

1. **Touch targets:** many controls in the canvas are under 44 px (filter chips, small buttons, the nav links). Build to 44 px and accept small visual drift; this is not "pixel-exact".
2. **Contrast:** Legality "Plata" `#757575` on `#0A202A` is about 3.3:1; fine for borders, not for text. Text must use `muted`.
3. **Spanish UI strings do not exist.** The canvas UI is English with Spanish content. "Spanish first" means we write the ES dictionary ourselves.
4. **AlDía and Pocket Ledger have almost no data** (only counts and status). We will invent minimal, clearly fake seed data in the same voice.
5. **Pulse "Sources" and Calendar are static.** Real behaviour (best times, fit score, gap suggestions) is defined only by one example each.
6. **Home date** says Wednesday Dec 16 while the week shown elsewhere is Dec 21-27; the seed will use one fixed "today".
7. **"Open in Canva" and "Ask attorney to check"** appear with no flow; treated as post-MVP stubs (see decisions D14 and D15).
8. **Roles:** the Editor role is only named, with no permissions list. A matrix is proposed in D6.

---

## 2. Decisions table

Each row has my **recommendation** and the question for you. Nothing below is built until you answer. Where you say "as recommended", I record it in the Decision column.

| ID | Topic | Recommendation | Why / what I am unsure about | Your answer |
|----|-------|----------------|------------------------------|-------------|
| D1 | Web framework | Next.js 15 App Router + TypeScript (strict) + Tailwind v4 with CSS variables for tokens | Suggested stack is fine. Tailwind maps cleanly to `var(--bd-*)` tokens. | Answered, see §6 |
| D2 | Repo layout | pnpm workspaces + Turborepo: `apps/web`, `apps/worker` (jobs, FFmpeg), `apps/desktop` (Tauri, P8), `packages/{ui,tokens,i18n,domain,adapters}`, `.github/workflows` | Shared packages stop the desktop and worker from copying UI or types. Fewer packages is also OK: say so if you want it smaller. | Answered, see §6 |
| D3 | Database | **Firestore** (as suggested) for P1-P7, behind a repository interface in `packages/domain` | Brand, post and message data is document-shaped and Firestore rules fit the "approver sees only own brand" rule. Trade-off: Pulse history and Insights aggregations are awkward in Firestore. Option: Postgres (Supabase/Cloud SQL) for everything. Do you accept Firestore, with BigQuery export for Insights/Pulse history later? | Answered, see §6 |
| D4 | Auth | Firebase Auth: email link + Google for Owner/Editor; **Approver = signed magic link** (custom token, scoped to one brand, expiring, revocable), no account | Matches "link on their phone". Needs: link lifetime (suggest 14 days, refreshable) and whether the approver must enter a name/phone code. | Answered, see §6 |
| D5 | Tenancy model | `agency → brands → everything`; one user may belong to several agencies later but the MVP has one agency per owner | Keeps rules simple. Is multi-agency per user needed? | Answered, see §6 |
| D6 | Roles | Owner: everything + billing + invites. Editor: all brands' content, no billing/invites/delete brand. Approver: one brand, read posts waiting for them, approve, request changes, comment. Enforced in Firestore rules **and** server code | The canvas only names the roles. Please confirm the Editor limits. | Answered, see §6 |
| D7 | Hosting | Web on **Firebase App Hosting** (Next.js SSR on Cloud Run, preview channels per PR); Functions 2nd gen for jobs; Cloud Run for FFmpeg | One cloud, one bill, previews included. Alternative: Vercel for web (best Next.js DX, extra vendor). | Answered, see §6 |
| D8 | Environments | `dev` (emulators), `staging` (preview channels + staging project), `prod` (main). Separate Firebase projects | Needed for "previews on PR, production on main" without touching real data. Do you have Firebase projects/billing set up, or should I document the steps? | Answered, see §6 |
| D9 | Video pipeline | Upload to Cloud Storage → Cloud Run job (FFmpeg) → transcript → Claude picks cuts/captions/B-roll as an **edit decision list (EDL, JSON)** → FFmpeg renders from the EDL. The timeline UI edits the same EDL | EDL is the key idea: the same file drives the web preview, Cloud Run and the local Tauri render in P8. | Answered, see §6 |
| D10 | Transcription | Start with a provider behind an interface. Recommend **Deepgram** (fast, es/en, word timestamps) or OpenAI `gpt-4o-transcribe`; self-hosted `whisper.cpp` for the desktop in P8 | The brief says TBD. Spanish quality and cost per hour matter. Do you have a preference or an existing account? | Answered, see §6 |
| D11 | AI | Claude API from server code only; default model `claude-sonnet-5-5` for ideas/captions/replies/checks, `claude-opus-5-5` for video EDL and Brand-kit extraction; prompt caching for the brand kit; structured outputs validated with Zod | Costs: a brand-rules check runs on every post. Do you want a per-brand monthly AI budget cap in settings? | Answered, see §6 |
| D12 | Brand-rules check | Hybrid: deterministic checks first (banned words, required notes, emoji/!), then a Claude pass for voice and legal claims; result blocks "Send to client" until resolved or overridden by Owner with a reason (logged) | "Nothing is published without approval" plus the check before the client. Can an Editor override, or only the Owner? | Answered, see §6 |
| D13 | i18n | `next-intl`, routes `/es/...` (default) and `/en/...`; dictionaries in `packages/i18n` with a CI check that ES and EN keys match. Brand content language is separate from UI language | Spanish first. I will write ES strings for the whole UI; you review. | Answered, see §6 |
| D14 | "Open in Canva" | Out of the MVP (button hidden). Revisit after P4 | The design has the button but no flow; Canva integration is its own project. | Answered, see §6 |
| D15 | "Ask attorney to check" | A **review request** to a named person (email + in-app task), shown as a blocked check until cleared. Implemented in P5 | Needs a "legal reviewer" per brand: new role, or use the Approver? | Answered, see §6 |
| D16 | Integration order | 1) Mock adapters for all (P1-P4). 2) **Meta (Instagram + Facebook)**: publish + comments/DMs + insights, start app review at the start of P2 because it takes weeks. 3) LinkedIn. 4) TikTok | Meta covers 2 of 4 networks and the most inbox value. TikTok's audit is slowest; LinkedIn needs Marketing Developer Platform approval for some scopes. Do you already have a Meta business app / verified business? | Answered, see §6 |
| D17 | Adapter design | One interface per capability (`PublishAdapter`, `InboxAdapter`, `InsightsAdapter`, `PulseSource`), per-network implementation + `mock`. Selected by env var `ADAPTERS=mock|live` and per brand/account | Lets P1 ship and lets staging mix mock and live. | Answered, see §6 |
| D18 | Pulse providers (order) | P7a: GDELT (news), YouTube Data API `chart=mostPopular` per region. P7b: Google Trends API (alpha, **apply now**), Instagram hashtags (30 per account per 7 days: needs a quota planner) and Business Discovery for the 5 competitors, Pinterest Trends. P7c: TikTok Creative Center through a third-party provider (**legal check: scraping Creative Center is against its terms; use a licensed data provider only**) | The TikTok source is the riskiest. Which third-party provider is acceptable (budget)? Or drop TikTok trends from the MVP? | Answered, see §6 |
| D19 | Pulse scoring | Fit score 0-100 = Claude judgement over (brand topics, voice, banned topics, audience, region) + recency/velocity from collectors; scores stored with a short "why" text so they are explainable; hidden items driven by brand-kit filters | The "9 hidden" card needs filters in the Brand kit (topics to avoid). | Answered, see §6 |
| D20 | Jobs | Cloud Scheduler → Functions for: publish due posts (every minute), collect Pulse, pull insights/inbox, token refresh, reminders. A `jobs` collection with idempotency keys and retries; a publish is **never** retried blindly (check network state first) | Duplicate posts are the worst failure here. | Answered, see §6 |
| D21 | Storage and media | Cloud Storage with per-brand prefixes; signed URLs for upload; originals kept, renders versioned; a lifecycle rule for old renders | Need a retention rule: how long do we keep raw footage? | Answered, see §6 |
| D22 | Realtime | Firestore listeners for approvals, job progress and inbox counts; no custom websocket | Simple, and fits the "AI working" state screen. | Answered, see §6 |
| D23 | PWA | In P1: manifest, icons from `app-icon.svg`, service worker for the shell and the approval/record routes; no offline editing | The approval and record phone screens benefit most. | Answered, see §6 |
| D24 | Desktop | Tauri 2 in `apps/desktop` loading the same Next build (static export of the shell + API from the hosted backend); FFmpeg sidecar for local renders; Fedora rpm first, then deb and AppImage | Next SSR does not run inside Tauri. We need the app UI to be client-renderable, which is a rule from P1: **no UI feature may depend on Next server rendering** (data through an API/SDK). Is that acceptable? | Answered, see §6 |
| D25 | Testing | Vitest (unit), Testing Library (components), Playwright (E2E, incl. mobile viewport and axe accessibility checks), Firestore rules tests on the emulator, visual snapshots against canvas screenshots for P1 | "Pixel-close" needs a measurable check. | Answered, see §6 |
| D26 | CI/CD | `.github/workflows`: `ci.yml` (lint, typecheck, test, build on every PR), `preview.yml` (preview deploy on PR), `deploy.yml` (production on `main`). Auth to GCP with Workload Identity Federation, no JSON keys | Follows your repo rules. I will write them; you run them. | Answered, see §6 |
| D27 | Fonts | Self-host Inter Tight, Instrument Serif, Montserrat, Cormorant Garamond with `next/font` (no runtime Google request). Brand-kit fonts: pick from a Google Fonts allowlist in MVP; uploaded font files later | Privacy and speed. Custom uploaded fonts raise licensing questions. | Answered, see §6 |
| D28 | Seed data | Seed script for the emulator and the mock repository: Legality Panamá (full, from canvas), AlDía, Pocket Ledger (small invented data), 4 users, one fixed "today" (12-16-2026) | The canvas dates are inconsistent (see 1.5). | Answered, see §6 |
| D29 | Product name in code | App name "Brand CD"; package scope `@brandcd/*`; repo name stays BrandCDWeb | Cosmetic. | Answered, see §6 |
| D30 | Privacy and legal | Panamá data-protection law (Ley 81 de 2019) applies to inbox contacts/leads. Add consent text and data deletion in P6; use the `panama-tech-compliance` skill at the start of P6 | Do you have other markets (EU/US clients) that add GDPR/CCPA? | Answered, see §6 |

---

## 3. Cross-cutting rules (apply to every phase)

- **Nothing publishes without approval.** The publish job refuses any post whose state is not `approved` and whose approval is not newer than the last edit. Tested in every phase that touches posts.
- **Brand-adaptive UI.** No component uses a hard-coded color, font or radius; everything reads tokens. A test renders each screen under both themes.
- **Accessibility.** Real `button`/`a`/`label`; 4.5:1 for text (automated token check + axe in Playwright); 44 px minimum targets; focus rings; reduced-motion support; every icon-only control has a label.
- **Secrets.** Never committed. `.env.example` documents every key (name, purpose, where to get it, which phase needs it). Server-side keys never reach the client bundle.
- **Bilingual.** No user-facing string in components; ES and EN dictionaries match (CI check).
- **UI portable to Tauri.** UI talks to a typed client SDK, not to Next server components (D24).
- **Per phase:** commits atomic with gitmoji subjects; lint, types, tests, build pass; this plan's Status and the decisions table updated; I tell you how to try it (seed data plus steps) and what is left. For phases that touch access, Firestore rules tests are required.

---

## 4. Phases

Definition of done for every phase also includes the common checklist in section 3.

### P1: Repo, CI, design tokens, app shell, every screen with mock data

**Scope**
- Monorepo (D2), Next.js app, Tailwind with brand tokens, ESLint/Prettier, strict TS, Vitest, Playwright, `.env.example`, README + `AGENTS.md`.
- `packages/tokens`: Brand CD and Legality themes, `BrandKit → tokens` function with contrast guard, `data-brand` attribute switch, brand switcher in the shell, "Use brand look in workspace" toggle (Brand kit) and a dev "brand" switch (as the `brand` prop in `Main`).
- i18n (ES default, EN) with the language switcher; fonts self-hosted.
- App shell and navigation (9 links, brand switcher incl. "All brands", connected accounts), logo assets, favicon/app icon, installable PWA (D23).
- All 15 screens from section 1.1 built from the shared components, with mock repository + mock adapters (D17, D28). Phone routes `/a/[token]` and `/r/[token]`. System states (empty, loading, error, check) built as real components and wired into the screens they belong to (e.g. AlDía's error from Home).
- Light interactivity that needs no backend: filters, tabs, aspect ratio toggle, week navigation, range selector, approve/request-changes updating local mock state.
- CI: `ci.yml`, `preview.yml`, `deploy.yml` written (D26); not run by me.

**Definition of done**
1. `pnpm install && pnpm dev` shows Home; every nav link and every in-canvas link resolves to a built screen (no 404s; link map checked by a test).
2. Each screen is compared with its canvas artboard at 1440 px (desktop) and 390 px (phone): Playwright screenshots stored next to the canvas references; differences listed in `docs/VALIDATION_P1.md`, none unexplained. Accepted differences: 44 px targets, i18n strings.
3. Switching Brand CD ⇄ Legality re-skins Ideas to match `Main` and `BrandMode` (colors, fonts, radius, "Brand look" label); other screens follow the same tokens.
4. A custom brand kit object (example: a third palette in a test) re-skins the whole app, and a kit with a failing contrast ratio is corrected and flagged.
5. ES and EN complete, keys match (CI check). Axe: zero serious/critical violations on all screens in both themes.
6. Lint, typecheck, unit tests, E2E smoke and build pass locally; CI workflows exist and lint clean (`actionlint`).
7. PWA installable (Lighthouse PWA checks), manifest and icons in place.
8. Plan Status updated; handoff note: how to run, what is mocked, open decisions.

### P2: Auth, multi-brand workspaces, roles, brand kit extraction

**Scope:** Firebase project setup and emulators; sign-in (D4); agency and brand creation ("Add a brand"); invites and role assignment (D6); Firestore rules plus rules tests; approver magic links (issue, scope, expire, revoke); Brand kit CRUD; upload a guide (PDF/URL) → Claude extracts colors, fonts, logos, voice rules, required notes, banned words and topics → review-and-correct UI → saved kit drives the theme; start Meta app review paperwork (D16).

**Definition of done:** a new Owner signs up, creates a brand, uploads the Legality guide (sample PDF) and gets an editable kit close to the canvas kit; the workspace re-skins from the stored kit; Editor and Approver accounts see exactly what D6 says (rules tests prove Approver cannot read another brand or any non-approval screen); extraction output is schema-validated and falls back to manual editing on failure; no API key in the client bundle (checked in CI).

### P3: Ideas, AI proposals, content plan

**Scope:** idea CRUD (text, link, voice note with transcription, uploads); "Ask AI for 5 ideas" from brand kit + client questions + (mock) Pulse/inbox signals; AI proposals (reel / carousel / text post) per idea with shot list, hook, networks; Regenerate and Tweak brief; Plan screen backed by data (topics and shares, rhythm per network, campaigns) and "Let the AI fill the month"; brand-rules check service (D12) used on every generated text; AI budget tracking (D11).

**Definition of done:** from an empty brand, create ideas, get 3 proposals that obey the brand's voice (tested against the Legality rules: usted, no emoji, no "!", required notes), generate a month plan matching topic shares within ±5% and rhythm; every AI call is logged with cost; prompts versioned; evals for the brand-rules check on a fixture set (including the canvas's "¡Agende hoy!" case).

### P4: Studio (video) and carousel editor

**Scope:** uploads (resumable) incl. from phone and the `/r/[token]` recorder with teleprompter and shot list (D9); Cloud Run FFmpeg worker; transcription (D10); AI edit pipeline (silence/um removal, jump cuts, captions with key-word highlight, auto B-roll, music at level, brand outro) producing an EDL; timeline UI (4 tracks) editing the EDL; "Tell the AI what to change" → Re-cut; aspect ratios 9:16 / 4:5 / 1:1; progress screen (real job state). Carousel editor from brand templates; slide edit; AI actions (Shorter, English version, Add a photo slide, Apply style to all); render slides to images.

**Definition of done:** raw 2-minute Spanish clip becomes a captioned 45 s reel in 9:16 within the stated time target (set after a P4 benchmark, target agreed with you); EDL round-trips (edit in timeline → render matches preview); failure states (bad file, job failure, retry) are shown; a 7-slide carousel renders from the Legality templates; legal-claim slides are flagged by the check; EDL schema documented so P8 can reuse it.

### P5: Approval flow, calendar, publishing adapters

**Scope:** post state machine (`draft → needs_check → ready_for_client → changes_requested | approved → scheduled → publishing → published | failed`); pre-client check gate (brand rules, legal claims, attorney review D15); approval link by phone (play, timestamped comments, approve, request changes; Spanish); reminders; Calendar (week/month/list, best times, gap suggestions); Publish screen (per-network preview and settings, log, reconnect + retry); publish job (D20); first live adapter (Meta: Instagram + Facebook) behind the adapter interface; LinkedIn and TikTok adapters as far as their reviews allow, otherwise stay on mock.

**Definition of done:** end-to-end test: Editor sends a checked post → approver approves on a phone viewport → post publishes at its time via the mock adapter (and, with live credentials, to a Meta test account); a post edited after approval cannot publish until re-approved; disconnected accounts put posts on hold with the error state shown on Home; duplicate-publish protection tested (job retried twice → one post).

### P6: Inbox and insights

**Scope:** inbox ingestion (comments + DMs) through adapters; AI replies in the brand's voice honoring rules (e.g. "no prices in public comments"); lead flags and person card; consultation request creation; "save the question as a post idea"; auto-like and auto-reply for thank-yous (opt-in per brand); insights ingestion, KPIs, charts, top posts, export report (PDF/CSV); "what this means for next month" generated from data and fed to Ideas; privacy and consent handling (D30).

**Definition of done:** conversations from the adapters appear grouped by person; suggested replies pass the brand-rules check; a reply is sent only by a person (or by an explicit auto-rule); Insights numbers match the mock/live source totals in a reconciliation test; report export works; data deletion for a contact works.

### P7: Pulse

**Scope:** collectors per D18 (GDELT, YouTube, Google Trends, Instagram hashtags + Business Discovery, Pinterest, TikTok provider) as scheduled jobs; history storage; normalization into `TrendItem` (type, source, region, velocity, window); brand-fit scoring with "why" (D19); filters for hidden items and "Show anyway"; alerts (threshold, weekly digest, send digest to client); "Turn into an idea" / "Draft a reel now" hooks into P3/P4; quota planner for Instagram hashtag search.

**Definition of done:** each enabled collector runs on schedule with retries and rate-limit handling; a trend ranks differently for two brands (Legality vs Pocket Ledger) and the scores come with explanations; hidden items respect the kit; an alert fires once per trend (dedupe); source failures degrade gracefully (Pulse shows "Updated X ago" and which source is down).

### P8: Linux desktop app (Tauri)

**Scope:** `apps/desktop` Tauri 2 wrapper reusing the web UI (D24); Fedora **rpm** first, then deb and AppImage; local FFmpeg sidecar rendering the EDL from P4 (hardware encoding if available); local `whisper.cpp` optional; signed updates; deep links for approval/recording flows; tray and notifications; offline-friendly Studio (queue renders, sync when online).

**Definition of done:** rpm installs on Fedora (current release) and runs; a Studio project renders locally from the same EDL with output matching the cloud render (frame count, duration, captions within tolerance); the app works against staging; build and packaging run in a workflow; install and uninstall documented step by step.

---

## 5. What I need from you now

1. Answers to the decisions table (a quick "as recommended" for all rows is fine; the ones that really need your input are **D3, D7, D8, D10, D16, D18, D24, D30**).
2. Confirm that the **Spanish UI strings** are mine to write in P1 and you review them.
3. Confirm that the canvas dates (Dec 16 on Home, Dec 21-27 on Calendar) can be unified to a single fixed "today" in seed data.

## 6. Decision log

Answered 12-19-2026. "As recommended" means the recommendation in the table stands.

| ID | Decision |
|----|----------|
| D10 | **Whisper, self-hosted** (`whisper.cpp`/`faster-whisper` behind a `TranscriptionProvider` interface). Replaces Deepgram/OpenAI. Same engine on Cloud Run and in the desktop app. |
| D11 | **Model-agnostic AI layer**: `LLMProvider` interface with Claude (default), OpenAI and Google (Gemini) implementations. Provider and model are selectable per agency and per task type. Default is Claude. |
| D14 | **No Canva integration, ever.** "Open in Canva" is removed from the design. All editing and previews live inside the app. |
| D15 | **"Ask Approver to check"** replaces "Ask attorney to check". Generic: the brand's Approver (or any named reviewer) gets a check request. No law-firm wording anywhere in the product UI; "legal claim" becomes "claim that needs review" in generic copy, and the seed brand keeps its own wording. |
| D16 | **Mock adapters only for now.** No live Meta, LinkedIn or TikTok calls and no app review work. Adapter interfaces stay so live ones can be added later. Same for Pulse sources (D18): mock collectors with realistic sample data. |
| Rest | As recommended, with these implementation changes: |
| D2 | **npm workspaces** instead of pnpm + Turborepo (pnpm is not installed in this container; fewer tools to rebuild). |
| D3/D7/D8/D24/D30 | As recommended. Tests run against the local emulators; the in-memory repo stays for demo mode. |
| Firebase project | Brand CD lives inside the existing shared project `nonprod-782ef` (decided 12-19-2026): Firestore database `brand-cd`, Storage bucket `nonprod-782ef-brand-cd`, Identity Platform tenant for a separate user list, custom claims prefixed `bcd_`. Users are a separate population from the other apps. |
| Language | Spanish UI strings written by me; canvas dates unified to a fixed "today" (Wed 12-16-2026 on Home, week of 12-21 to 12-27 on Calendar kept as the "next week" view). |
| Git | Repo initialised by me; commits follow the global commit rules; I do not push. |

### Limits of this environment (known before starting)
- No Rust toolchain: P8 (Tauri) can be scaffolded but **not compiled or packaged here**.
- No Firebase project or credentials, no API keys: P2-P7 are built and tested against emulators/mocks, and every live integration is flagged "not verified live".
- Whisper is available locally (`whisper`), FFmpeg 9 is installed: the local video pipeline can be tested for real.


## 7. Status

Last updated 12-23-2026. Details of what was and was not verified: `docs/VALIDATION.md`.

| Phase | Status | What exists | What is left |
|-------|--------|-------------|--------------|
| P0 Canvas + plan | Done | Plan, decisions, logos | |
| P1 Shell + all screens (mock) | **Done, one criterion open** | Monorepo, CI files, tokens with contrast guard, shell, 15 screens in es/en, brand look toggle, PWA, 91 E2E/a11y tests | Automated pixel comparison with the canvas; Spanish versions of seed content |
| P2 Auth, roles, brand kit | **Done, verified on emulators and by hand on `nonprod-782ef`** | Tenant sign-in, auth gate, `bcd_*` claims, role matrix with rules tests, `FirestoreRepo`, owner-only member invite and removal and approver links (create, copy, revoke) in the UI, brand kit extraction from an uploaded guide (PDF read on the server, merged without losing the owner's edits), create a new brand from Home, sign out | Email-link sign-in against the real tenant |
| P3 Ideas, proposals, plan | **Done (live AI untested)** | Server routes `/api/ai/*` (ideas, proposals, month plan, brand check, brand kit) behind roles and a monthly token budget per brand, call log with prompt version, brand-safe proposals, month plan within 5 points of the topic shares, usted check for formal-Spanish brands | First real AI call with the owner's key; Spanish seed content |
| P4 Studio + carousel | **Mostly done** | Real worker (Whisper, silence cut, captions, B-roll, music, 3 aspect ratios), job queue in Firestore, Storage upload from Studio, job status in the UI | Carousel slide-to-image, LLM-driven re-cut; worker not deployed |
| P5 Approval, calendar, publishing | **Done on mocks** | Staff cannot approve (rules), "Ask the approver to check" behind the brand-rules gate, phone link flow with a visible error and retry, transactional publish tick and its Cloud Scheduler endpoint, mock adapters | Reminders by email; live adapters (D16) |
| P6 Inbox + insights | **Done on mocks** | Both screens, reply check against brand rules, CSV and PDF export, erase a person's conversations | Live ingestion (D16) |
| P7 Pulse | **Done on mock collectors** | Collector job with retry and back-off, history, per-brand fit scoring, one alert per trend, collector health in the screen | Live sources (D16, D18) |
| P8 Desktop | **Compiles and packages; click-through pending** | Render guard in Rust (allow-list of ffmpeg arguments, tested with a real render), Tauri shell that loads the web app and renders locally from Studio, rpm built (3.8 MiB), binary starts, manual rpm workflow | Install the rpm and try Studio render inside the window; deb and AppImage; production origin in the capability |
| P9 Canvas update of 12-23-2026 | **Done on mocks** (branch `feat/canvas-12-23`) | Menu grouped by loop stage; top bar with search (Ctrl K), Create, notifications, help and account; motion (route wipe, skeleton reveals, drawer, approved moment, bold or calm setting, off with reduced motion); new screens Approvals, Library, Reports, Settings and phone Today; Calendar status words and time zone; Publish saved hashtag sets, snippets, "Made with AI" label and tracked link; Ideas status, owner, due date and board view; Insights comparison note and link to Reports; Studio undo and redo, transcript, AI cut or raw view, transition presets, export note; Home waiting card goes to Approvals | Real storage for Library uploads and Drive import; settings are not saved yet (local state only); report PDF uses the browser's print; competitor numbers are placeholders; reel transitions are previews, not yet in the render |

### 7.1 How to try the 12-23-2026 update

1. Run `npm install`, then `npm run dev -w @brandcd/web`.
2. Open `/es/b/legality/approvals`. Click a post, then "Aprobar y programar" to see the approved moment.
3. Press Ctrl K anywhere and type "calendar" to jump there.
4. Open `/es/settings#motion` and switch between Intenso and Tranquilo.
5. Open `/es/b/legality/studio`, change the ratio to 1:1, then press Ctrl Z.
6. Open `/es/today` on a phone-sized window.
7. Add `?loading=demo` to any screen to see the skeletons load section by section.

