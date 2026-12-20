import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { loadEnvConfig } from "@next/env";
import { resolve } from "node:path";

// One env file for the whole monorepo: <repo>/.env.local (Next only reads apps/web by default).
loadEnvConfig(resolve(process.cwd(), "../.."), process.env.NODE_ENV !== "production", undefined, true);

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");
// Explicit inlining: Next only auto-inlines NEXT_PUBLIC_* it found in apps/web, so pass the root ones through `env`.
const publicEnv = Object.fromEntries(Object.entries(process.env).filter(([k, v]) => k.startsWith("NEXT_PUBLIC_") && v !== undefined)) as Record<string, string>;
const config: NextConfig = {
  env: publicEnv,
  // E2E runs its own dev server beside the developer's (Next allows one per distDir).
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  transpilePackages: ["@brandcd/tokens", "@brandcd/domain", "@brandcd/adapters", "@brandcd/ai", "@brandcd/edl"],
  reactStrictMode: true,
  agentRules: false,
  experimental: { agentUpgrade: false },
};
export default withNextIntl(config);
