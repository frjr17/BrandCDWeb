import { defineConfig, devices } from "@playwright/test";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";

// "As a user" run against the REAL app code with the Firebase emulators (Auth, Firestore, Storage). Never touches a real project.
// Start it with `npm run e2e:live` from the repo root (the emulators wrap this command).
function cached(): string | undefined {
  if (process.env.PW_CHROMIUM) return process.env.PW_CHROMIUM;
  const root = `${homedir()}/.cache/ms-playwright`;
  if (!existsSync(root)) return undefined;
  const d = readdirSync(root).find((x) => x.startsWith("chromium_headless_shell-"));
  const p = d && `${root}/${d}/chrome-headless-shell-linux64/chrome-headless-shell`;
  return p && existsSync(p) ? p : undefined;
}
const port = 3201;
export const LIVE = { project: "demo-brandcd", approvalSecret: "live-test-approval-secret-0123456789-abcdef", cronSecret: "live-test-cron-secret-0123456789-abcdefgh" };
export default defineConfig({
  testDir: "./e2e-live", timeout: 90_000, fullyParallel: false, workers: 1, retries: 0, reporter: [["list"]],
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure", launchOptions: { executablePath: process.env.CI ? undefined : cached() } },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 } } }],
  webServer: {
    command: `npx next dev -p ${port}`, port, reuseExistingServer: false, timeout: 240_000,
    env: {
      // Process env beats .env.local: emulators and fake keys only, and every real AI key blanked so no paid call can happen.
      NEXT_DIST_DIR: ".next-live", NEXT_PUBLIC_AUTH_REQUIRED: "1", NEXT_PUBLIC_USE_EMULATORS: "1",
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: LIVE.project, NEXT_PUBLIC_FIREBASE_API_KEY: "fake-api-key", NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "localhost",
      NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: `${LIVE.project}.appspot.com`, NEXT_PUBLIC_FIRESTORE_DATABASE_ID: "(default)", NEXT_PUBLIC_FIREBASE_TENANT_ID: "",
      FIREBASE_SERVICE_ACCOUNT: "", APPROVAL_LINK_SECRET: LIVE.approvalSecret, CRON_SECRET: LIVE.cronSecret,
      ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", GOOGLE_AI_API_KEY: "", AI_PROVIDER: "claude",
    },
  },
});
