# Brand CD

AI-first social media manager for agencies with several brands. See `docs/PLAN_BRAND_CD.md` for the plan, decisions and status, and `AGENTS.md` for how the repo works.

## Try it (step by step)
1. Install Node 22+ and run `npm install` in this folder.
2. Run `npm run dev` and open http://localhost:3000/es (Spanish) or /en.
3. The sample data is Legality Panamá, AlDía and Pocket Ledger. Nothing is real: every network and AI call is a mock.
4. To see the brand re-skin: open Ideas for Legality and press the "Imagen de marca" switch, or use Brand kit → "Use brand look in workspace".
5. Phone screens: /es/a/demo (client approval) and /es/r/demo (recorder).
6. Checks: `npm run lint`, `npm run typecheck`, `npm test`. For E2E: `cd apps/web && npx playwright install chromium && npm run e2e`.
7. Video pipeline demo: `npm test -w @brandcd/worker` (needs `ffmpeg`, `espeak-ng` and a faster-whisper Python; see `.env.example`).
