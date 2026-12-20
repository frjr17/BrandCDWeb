# Connect Brand CD to your Firebase project (step by step)

Written 12-19-2026. Project: `nonprod-782ef` (shared with other apps). Brand CD stays isolated inside it:

| What | Brand CD uses | Why |
|------|---------------|-----|
| Firestore | database `brand-cd` | Your other apps keep `(default)` untouched |
| Storage | bucket `nonprod-782ef-brand-cd` | Rules are per bucket; ours deny everything outside `brands/{id}/` |
| Auth | an Identity Platform **tenant** | Separate user list; people from other apps do not exist here |
| Claims | `bcd_role`, `bcd_brands` | Prefixed so they never clash with another app's `role` |

**What is verified and what is not.** The rules, claims logic, Firestore repo and approval links are tested against the *local emulators* (`npm run test:rules`). Nothing has been run against `nonprod-782ef` itself: the deploy commands below are untested on the real project. Run them yourself and read their output before trusting them.

## 1. Authentication (Identity Platform with a tenant)
Multi-tenancy is **not** in the Firebase console. It lives in the Google Cloud console (menu names may drift; if one is missing, look for the closest match).
1. Firebase console → Authentication → Settings. Items with a blue lock (Blocking functions, User activity logging) mean the project is not on Identity Platform yet. Click one and accept **Upgrade** (needs the Blaze plan; free up to 50,000 monthly active users).
2. Google Cloud console → Identity Platform → **Settings** → **Security** tab → turn on **Allow tenants** (multi-tenancy) → save. Direct link: https://console.cloud.google.com/customer-identity/settings?project=nonprod-782ef
3. Same console → **Tenants** → **Create tenant**, name it `brandcd`. Copy its **Tenant ID** (looks like `brandcd-abc12`).
4. Open the tenant → its sign-in providers → enable **Email/Password with email link (passwordless)** and **Google** (Google asks for the same client id and secret you can see in Firebase → Authentication → Sign-in method → Google).
5. Firebase console → Authentication → Settings → **Authorised domains** (project-wide): add the domain where the app will run. `localhost` is already there.

## 2. Variables in `.env.local`
Copy the new keys from `.env.example` and fill them (values never go in git):
```
NEXT_PUBLIC_FIRESTORE_DATABASE_ID=brand-cd
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=nonprod-782ef-brand-cd
NEXT_PUBLIC_FIREBASE_TENANT_ID=<the tenant id from step 1>
NEXT_PUBLIC_AUTH_REQUIRED=1
NEXT_PUBLIC_USE_EMULATORS=0
```
Put comments on their own line, not after a value.

## 3. Credentials for the server
Run once: `gcloud auth application-default login` and pick the account that can access `nonprod-782ef`. Leave `FIREBASE_SERVICE_ACCOUNT` empty. In production the runtime service account is used instead.

## 4. Publish the security rules
From the repo root, after logging in with `firebase login`:
```
firebase deploy --only firestore:brand-cd,storage --project nonprod-782ef
```
Check that the output names the database `brand-cd` and the bucket `nonprod-782ef-brand-cd`. If it mentions `(default)`, stop: do not continue.

## 5. Give yourself access
Only the server can grant access (claims). First sign in once at `/es/login` so your user exists in the tenant, then:
```
cd apps/web
node --env-file=../../.env.local scripts/grant-access.mjs you@agency.com owner all
```
Sign out and in again so the new claims reach your token. Invite others the same way (`editor all`, or `approver legality` for a client; an approver gets exactly one brand).

## 6. Sample data (optional)
`cd apps/web && npx tsx --env-file=../../.env.local scripts/seed-firestore.mts --real` writes Legality Panamá, AlDía and Pocket Ledger into `brand-cd`. It refuses to run without `--real` so it cannot hit the real project by accident.

## 7. Run it
`npm run dev`, open http://localhost:3000/es → you are sent to the sign-in page → after sign-in the workspace reads and writes Firestore. With `NEXT_PUBLIC_AUTH_REQUIRED=0` you get the demo mode with sample data and no login.

## 8. Approver links and team
In the app (as owner): **Home → Equipo y roles → Invitar** adds an editor or an approver (an approver gets exactly one brand). **Calendario → Crear enlace** makes the phone link for the client (14 days, one brand, revocable from the same list). No terminal needed. Sign out with the **Cerrar sesión** button at the bottom of the side menu; new permissions only reach your token after signing in again.

## 9. GitHub (CI and deploys)
Repository variables: `FIREBASE_PROJECT_ID`, `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_DEPLOY_SERVICE_ACCOUNT`; secret `FIREBASE_SERVICE_ACCOUNT`. Until they exist the preview and production jobs skip themselves.

## 10. Scheduled jobs (Cloud Scheduler)
Two endpoints run the background work. Both need the header `Authorization: Bearer <CRON_SECRET>` and refuse everything else.
1. Put a long random value in `CRON_SECRET` (server environment only, never `NEXT_PUBLIC_`).
2. Create two Cloud Scheduler jobs that call the deployed web app with that header:
   - every minute: `POST /api/jobs/publish-tick` (publishes scheduled posts that have a current approval, one claim per post, per-network log).
   - every hour: `POST /api/jobs/pulse-collect` (collects trends with retry and back-off, keeps history, creates one alert per trend).
3. Deploy the new composite index: `firebase deploy --only firestore:indexes --project nonprod-782ef` (the worker queue needs `jobs` by status and start time).

## 11. The video worker
`npm run serve -w @brandcd/worker` polls `brands/{id}/jobs` in Firestore, claims one job at a time (stale claims are retried after 15 min, at most 3 attempts), reads footage from and writes renders to the Storage bucket, only inside `brands/{brandId}/`. It needs FFmpeg and Whisper on the machine, the same server credentials as step 3, and `FIREBASE_STORAGE_BUCKET`. In Studio the person uploads footage, presses edit or render, and watches the job status.

## Lessons from the first real run
- A repeated variable in `.env.local` silently wins from the bottom (a second `NEXT_PUBLIC_USE_EMULATORS=1` sent the browser to the emulators).
- `grant-access.mjs` locally needs `gcloud auth application-default set-quota-project nonprod-782ef`, or Google answers 403 SERVICE_DISABLED.
- The Google provider inside the **tenant** keeps its own client id and secret; "invalid client secret" means that copy is stale.

## Not done yet
- Proposals, trends and the member list are not stored as Firestore documents by the web repo (trends do come from the collector; members come from the API).
- Reminders by email, carousel slide-to-image, LLM-driven re-cut.
