import { defineConfig } from "vitest/config";
// *.emulator.test.ts needs the Firestore emulator: it runs through `npm run test:rules` from the repo root.
export default defineConfig({ test: { include: ["src/**/*.test.ts"], exclude: ["**/*.emulator.test.ts", "node_modules/**"], testTimeout: 60_000 } });
