import { defineConfig } from "vitest/config";
export default defineConfig({ test: { include: ["tests/rules/**/*.test.ts", "apps/web/src/**/*.emulator.test.ts", "apps/worker/src/**/*.emulator.test.ts"], testTimeout: 30000, hookTimeout: 60000 } });
