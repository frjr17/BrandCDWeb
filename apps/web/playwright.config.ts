import { defineConfig, devices } from "@playwright/test";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";

// Locally the matching Playwright browser may be missing; fall back to any cached chromium headless shell.
function cached(): string | undefined {
  if (process.env.PW_CHROMIUM) return process.env.PW_CHROMIUM;
  const root = `${homedir()}/.cache/ms-playwright`;
  if (!existsSync(root)) return undefined;
  const d = readdirSync(root).find((x) => x.startsWith("chromium_headless_shell-"));
  const p = d && `${root}/${d}/chrome-headless-shell-linux64/chrome-headless-shell`;
  return p && existsSync(p) ? p : undefined;
}
const port = Number(process.env.E2E_PORT ?? 3200);
export default defineConfig({
  testDir: "./e2e", timeout: 60_000, fullyParallel: true, retries: process.env.CI ? 1 : 0, reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure", launchOptions: { executablePath: process.env.CI ? undefined : cached() } },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 } }, testIgnore: /phone/ },
    { name: "phone", use: { ...devices["Pixel 7"], defaultBrowserType: "chromium" }, testMatch: /phone/ },
  ],
  webServer: { command: process.env.CI ? `npm run build && npx next start -p ${port}` : `npx next dev -p ${port}`, port, reuseExistingServer: !process.env.CI, timeout: 240_000,
    // E2E runs the mock demo. Process env beats .env.local, so a developer's real Firebase settings never leak into tests.
    env: { NEXT_PUBLIC_AUTH_REQUIRED: "0", NEXT_PUBLIC_USE_EMULATORS: "0", NEXT_DIST_DIR: ".next-e2e" } },
});
