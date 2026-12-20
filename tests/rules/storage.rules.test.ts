import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { ref, uploadBytes, getBytes } from "firebase/storage";
import { afterAll, beforeAll, describe, it } from "vitest";

let env: RulesTestEnvironment;
const as = (role: string, brands: string[]) => env.authenticatedContext("u1", { bcd_role: role, bcd_brands: brands }).storage();
beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: "brand-cd-storage", storage: { rules: readFileSync("firebase/storage.rules", "utf8"), host: "127.0.0.1", port: 9199 } });
  await env.withSecurityRulesDisabled(async (ctx) => { await uploadBytes(ref(ctx.storage(), "brands/legality/footage/a.mp4"), new Uint8Array([1, 2, 3])); });
});
afterAll(async () => { await env?.cleanup(); });

describe("storage rules", () => {
  it("staff read and write their own brand's media", async () => {
    const s = as("editor", ["legality"]);
    await assertSucceeds(getBytes(ref(s, "brands/legality/footage/a.mp4")));
    await assertSucceeds(uploadBytes(ref(s, "brands/legality/footage/b.mp4"), new Uint8Array([9])));
    await assertSucceeds(uploadBytes(ref(as("owner", ["*"]), "brands/aldia/footage/c.mp4"), new Uint8Array([9])));
  });
  it("another brand's staff, approvers and signed-out users get nothing", async () => {
    await assertFails(getBytes(ref(as("editor", ["aldia"]), "brands/legality/footage/a.mp4")));
    await assertFails(uploadBytes(ref(as("editor", ["aldia"]), "brands/legality/footage/x.mp4"), new Uint8Array([1])));
    await assertFails(getBytes(ref(as("approver", ["legality"]), "brands/legality/footage/a.mp4")));
    await assertFails(getBytes(ref(env.unauthenticatedContext().storage(), "brands/legality/footage/a.mp4")));
  });
  it("claims from another app and paths outside brands/ grant nothing", async () => {
    await assertFails(getBytes(ref(env.authenticatedContext("u2", { role: "owner", brands: ["*"] }).storage(), "brands/legality/footage/a.mp4")));
    await assertFails(uploadBytes(ref(as("owner", ["*"]), "other/secret.txt"), new Uint8Array([1])));
  });
});
