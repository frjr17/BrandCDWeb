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

## 8. Approver links
`POST /api/approval-links` with `Authorization: Bearer <ID token>` and `{ "brandId": "legality" }` returns `{ path: "/a/<token>" }` (14 days, revocable, one brand). There is **no button for this in the UI yet**.

## 9. GitHub (CI and deploys)
Repository variables: `FIREBASE_PROJECT_ID`, `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_DEPLOY_SERVICE_ACCOUNT`; secret `FIREBASE_SERVICE_ACCOUNT`. Until they exist the preview and production jobs skip themselves.

## Not done yet
- Storage uploads from the UI and the Studio → worker link.
- A UI to create approver links and invite members (the scripts above do it).
- Proposals, trends and members still come from the in-memory seed (only brands, ideas, posts and threads live in Firestore).
- If an approval request fails on the network, the phone screen still shows "thanks" (the failure is not surfaced yet).
