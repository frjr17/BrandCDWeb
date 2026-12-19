import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");
const config: NextConfig = {
  transpilePackages: ["@brandcd/tokens", "@brandcd/domain", "@brandcd/adapters", "@brandcd/ai"],
  reactStrictMode: true,
  agentRules: false,
  experimental: { agentUpgrade: false },
};
export default withNextIntl(config);
