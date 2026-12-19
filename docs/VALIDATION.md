# Validation log

Updated 12-19-2026. Says what was run, what passed and what was **not** verified. Nothing here is claimed beyond that.

## Automated checks (all green at the time of writing)
| Check | Command | Result |
|-------|---------|--------|
| Types | `npm run typecheck` | 0 errors, all workspaces |
| Lint | `npm run lint` | 0 errors, 9 warnings (React-compiler hints, anonymous default exports) |
| Unit and integration | `npm test` | tokens 5, domain 18, adapters 6, ai 11, web 11, worker 6 |
| Firestore rules | `npm run test:rules` (emulator, needs Java) | 9 passed: approver scope, staff scope, server-only collections |
| Build | `next build` in `apps/web` | passes |
| E2E and accessibility | Playwright (`apps/web/e2e`) | 91 passed: all screens in es and en, both themes, axe wcag2a/2aa/21aa with zero serious or critical, 44 px targets, internal link map without 404, brand-look toggle, language switch, add idea, phone approval, recorder fallback |
| Real video pipeline | `apps/worker` tests | espeak-ng Spanish speech with inserted silences: silences detected, faster-whisper `small` transcribes it, EDL is generated, FFmpeg renders a 1080x1920 mp4 with captions, B-roll and audio; 1:1 render without transcript also passes |

## Not verified / not done (be aware)
- **Pixel closeness to the canvas (P1 criterion 2)** was only checked by eye on a few screenshots (Ideas in both themes looks right). No automated screenshot diff against the canvas exists yet.
- **Seed content** that came from the canvas in English (proposal titles, idea notes, shot lists) stays English in `/es`. UI chrome is fully bilingual.
- **No Firebase project.** Auth, Firestore data layer and Storage are not wired into the UI. What exists: rules plus tests, role matrix, signed approver links, brand-kit extractor. The app runs on the in-memory repo. The approval route `/a/[token]` accepts any token (TODO(P2) in `approve.tsx`).
- **No live AI calls.** The Claude/OpenAI/Google providers are tested against faked HTTP only. No API key was available. UI buttons ("Ask AI for 5 ideas", etc.) use local mock content.
- **Studio is not connected to the worker.** The timeline produces an EDL (`lib/edl.ts`) and the worker renders EDLs, but the browser does not upload or call it yet.
- **All integrations are mocks (D16).** Publishing, inbox, insights and Pulse sources are simulated.
- **Desktop (P8)** is a scaffold. No Rust toolchain here, so it was never compiled. See `docs/DESKTOP.md`.
- **CI workflows** were written and YAML-parsed only. They were not run (and by your rule I do not run them). The preview and deploy jobs skip themselves until the repo variables exist.
- **PWA**: manifest, icons and service worker exist; Lighthouse PWA audit was not run.
- Playwright's own browser build is not installed here; tests run on a cached chromium headless shell (`playwright.config.ts` finds it; CI installs the matching one).
