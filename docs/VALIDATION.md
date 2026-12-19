# Validation log

Updated 12-19-2026. Says what was run, what passed and what was **not** verified. Nothing here is claimed beyond that.

## Automated checks (all green at the time of writing)
| Check | Command | Result |
|-------|---------|--------|
| Types | `npm run typecheck` | 0 errors, all workspaces |
| Lint | `npm run lint` | 0 errors, 9 warnings (React-compiler hints, anonymous default exports) |
| Unit and integration | `npm test` | tokens 5, domain 18, adapters 6, ai 11, web 11, worker 6 |
| Firestore rules and server logic | `npm run test:rules` (emulators, needs Java) | 18 passed: approver and staff scope, server-only collections, claims from other apps get nothing, FirestoreRepo for owner / one-brand editor / approver, approval links (issue, approve, double decision, out-of-scope post, forged, unknown, revoked, expired, other brand) |
| Build | `next build` in `apps/web` | passes |
| E2E and accessibility | Playwright (`apps/web/e2e`) | 91 passed: all screens in es and en, both themes, axe wcag2a/2aa/21aa with zero serious or critical, 44 px targets, internal link map without 404, brand-look toggle, language switch, add idea, phone approval, recorder fallback |
| Real video pipeline | `apps/worker` tests | espeak-ng Spanish speech with inserted silences: silences detected, faster-whisper `small` transcribes it, EDL is generated, FFmpeg renders a 1080x1920 mp4 with captions, B-roll and audio; 1:1 render without transcript also passes |

## Not verified / not done (be aware)
- **Pixel closeness to the canvas (P1 criterion 2)** was only checked by eye on a few screenshots (Ideas in both themes looks right). No automated screenshot diff against the canvas exists yet.
- **Seed content** that came from the canvas in English (proposal titles, idea notes, shot lists) stays English in `/es`. UI chrome is fully bilingual.
- **Firebase is wired but only verified on the emulators.** Sign-in (email link, Google, tenant), claims, `FirestoreRepo`, approval API and the grant-access and seed scripts exist and are tested locally. Nothing was run against `nonprod-782ef`; the sign-in pages were never opened in a browser against a real tenant. Storage is not used by the UI yet. See `docs/DEPLOY.md`. With `NEXT_PUBLIC_AUTH_REQUIRED=0` (default) the app is the mock demo and `/a/<any token>` shows sample data.
- **No live AI calls.** The Claude/OpenAI/Google providers are tested against faked HTTP only. No API key was available. UI buttons ("Ask AI for 5 ideas", etc.) use local mock content.
- **Studio is not connected to the worker.** The timeline produces an EDL (`lib/edl.ts`) and the worker renders EDLs, but the browser does not upload or call it yet.
- **All integrations are mocks (D16).** Publishing, inbox, insights and Pulse sources are simulated.
- **Desktop (P8)** is a scaffold. No Rust toolchain here, so it was never compiled. See `docs/DESKTOP.md`.
- **CI workflows** were written and YAML-parsed only. They were not run (and by your rule I do not run them). The preview and deploy jobs skip themselves until the repo variables exist.
- **PWA**: manifest, icons and service worker exist; Lighthouse PWA audit was not run.
- Playwright's own browser build is not installed here; tests run on a cached chromium headless shell (`playwright.config.ts` finds it; CI installs the matching one).
