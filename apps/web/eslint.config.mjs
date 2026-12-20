import next from "eslint-config-next";
import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";
export default [...next, ...coreWebVitals, ...typescript, { ignores: [".next/**", ".next-e2e/**", ".next-live/**", "e2e-live/**", "playwright.live.config.ts", "src/i18n/generated/**", "e2e/**", "playwright-report/**", "next-env.d.ts"] },
  { rules: { "@next/next/no-img-element": "off", "react-hooks/set-state-in-effect": "warn", "react-hooks/refs": "warn", "react-hooks/static-components": "warn" } }];
