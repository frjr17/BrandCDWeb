# Validation log

Updated 12-23-2026. Says what was run, what passed and what was **not** verified. Nothing here is claimed beyond that.

## Automated checks (all green at the time of writing)
| Check | Command | Result |
|-------|---------|--------|
| Types | `npm run typecheck` | 0 errors, all workspaces |
| Lint | `npm run lint` | 0 errors, 14 warnings (React-compiler hints such as set-state-in-effect) |
| Unit and integration | `npm test` | tokens 5, domain 23, adapters 6, ai 24, edl 2, web 22, worker 10 |
| Firestore and Storage rules, server logic | `npm run test:rules` (emulators, needs Java 21) | 51 passed: approver and staff scope, staff cannot approve or schedule without an approval, server-only collections (AI usage, trends, alerts, jobs), claims from other apps get nothing, Storage paths, AI core (roles, budget, log), members, publish tick (claim, retry, idempotent), Pulse collector (retry, history, one alert), worker queue (claim, stale, retries) |
| Live user journey | `npm run e2e:live` (Auth + Firestore + Storage emulators, real Next dev server) | 11 passed: login redirect, owner email-link sign-in sees 3 brands, a person without claims gets nothing, invite an approver, invalid invite refused, staff cannot approve, create / use / revoke a phone approval link, AI failure message, scheduler endpoint needs the secret, sign out |
| Build | `next build` in `apps/web` | passes |
| E2E and accessibility (mock mode) | Playwright (`apps/web/e2e`) | 128 passed on 12-23-2026 (against `next build` + `next start`): adds Approvals, Library, Reports, Settings and phone Today to every route check; approve in the drawer, Ctrl K search, motion setting, Studio undo. Before that, 95 passed: all screens in es and en, both themes, axe with zero serious or critical, 44 px targets, link map without 404, add and save flows, invite form, approver links, phone approval incl. the error and retry case, recorder fallback |
| Real video pipeline | `apps/worker` tests | speech with silences: silences detected, Whisper transcribes, EDL generated, FFmpeg renders 1080x1920 with captions, B-roll and audio; the job runner does auto-edit and render end to end |
| Desktop render guard | `cargo test -p render-guard` (in `apps/desktop`) | 9 passed: allow-list rejects foreign inputs, unknown filters, paths outside `~/Videos/Brand CD`; a real ffmpeg render through the guard; same argument builder as the web (contract fixture) |

Two real bugs were found only by the live journey and are fixed: a fresh sign-in was sent back to the login screen (session stayed "signed out" while claims loaded), and in dev mode the Firestore listeners were closed by React's mount-cleanup-mount and never reopened (no brands on screen).

## 12-23-2026 canvas update: also checked
- `npm run typecheck`, `npm run lint` (0 errors, 14 warnings, all in files that had them before), `npm test`, `npm run build`: pass.
- Screenshots looked at by eye: Approvals with the drawer open, Reports, Studio, Settings at 1440 px; Today and Approvals at 390 px.
- Not run for this update: `npm run test:rules` and `npm run e2e:live` (no emulators here). No Firestore rules changed. Idea `status`, `ownerId` and `due` are new optional fields; the live repo does not write them yet.

## Not verified / not done (be aware)
- **Pixel closeness to the canvas (P1 criterion 2)** was only checked by eye on a few screenshots. No automated screenshot diff exists.
- **Seed content** that came from the canvas in English (proposal titles, idea notes, shot lists) stays English in `/es`. UI chrome is fully bilingual.
- **Real Firebase** was exercised by hand by the owner (tenant sign-in with Google, brands from `brand-cd`, grant-access, seed). The email-link sign-in, the Studio uploads to the real bucket and the server AI routes were only run against emulators or fakes.
- **No live AI calls.** The Claude/OpenAI/Google providers and `/api/ai/*` are tested with faked HTTP. The first real call needs the owner's keys in `.env.local`; it should be done once as a smoke test.
- **Desktop (P8):** `cargo check` passes and `tauri build --bundles rpm` builds the rpm; the binary starts and stays open for 8 s. The rpm was not installed and the Studio buttons (pick footage, render locally) were not clicked in the window. No deb or AppImage was built.
- **All integrations are mocks (D16).** Publishing, inbox, insights and Pulse sources are simulated.
- **Not built:** carousel slide-to-image rendering, reminders (no email), LLM-driven re-cut in Studio, deb and AppImage, desktop icons, local whisper.cpp inside the desktop app.
- **Cloud Scheduler and the worker** were never deployed. The endpoints and the worker loop are tested locally only (`docs/DEPLOY.md` sections 10 and 11).
- **CI workflows** were written and YAML-parsed only. They were not run (and by the owner's rule I do not run them). `desktop.yml` is manual and was never run.
- **PWA**: manifest, icons and service worker exist; Lighthouse PWA audit was not run.
- Playwright's own browser build is not installed here; tests run on a cached chromium headless shell (`playwright.config.ts` finds it; CI installs the matching one).
