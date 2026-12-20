// Runs only through `npm run test:rules` (emulator). Excluded from the default vitest include.
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, type Firestore } from "firebase/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BRANDS, IDEAS, POSTS } from "@brandcd/domain";
import { createFirestoreRepo } from "./firestore-repo";

let env: RulesTestEnvironment;
const until = async (f: () => boolean) => { for (let i = 0; i < 100 && !f(); i++) await new Promise((r) => setTimeout(r, 50)); };
beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: "brand-cd-repo", firestore: { rules: readFileSync("firebase/firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    for (const b of BRANDS) await setDoc(doc(db, `brands/${b.id}`), JSON.parse(JSON.stringify(b)));
    for (const i of IDEAS) await setDoc(doc(db, `brands/${i.brandId}/ideas/${i.id}`), JSON.parse(JSON.stringify(i)));
    for (const p of POSTS) await setDoc(doc(db, `brands/${p.brandId}/posts/${p.id}`), JSON.parse(JSON.stringify(p)));
  });
});
afterAll(async () => { await env?.cleanup(); });

describe("FirestoreRepo", () => {
  it("owner of all brands sees every brand and its data, and writes persist", async () => {
    const db = env.authenticatedContext("o", { bcd_role: "owner", bcd_brands: ["*"] }).firestore() as unknown as Firestore;
    const errors: Error[] = [];
    const repo = createFirestoreRepo(db, "all", (e) => errors.push(e)); await repo.ready;
    await until(() => repo.get().posts.length === POSTS.length);
    expect(repo.get().brands.map((b) => b.id).sort()).toEqual(["aldia", "legality", "pocketledger"]);
    const idea = repo.addIdea("legality", "Idea desde Firestore");
    await until(() => repo.get().ideas.some((i) => i.id === idea.id));
    expect((await getDoc(doc(db, `brands/legality/ideas/${idea.id}`))).data()?.title).toBe("Idea desde Firestore");
    repo.patchPost("post-reel", { caption: "Texto editado por el dueño" });             // staff edit persists
    await until(() => repo.get().posts.find((p) => p.id === "post-reel")?.caption === "Texto editado por el dueño");
    expect(errors).toEqual([]);
    repo.setPostState("post-reel", "approved");                                        // D6: only an approver approves
    await until(() => errors.length > 0);
    expect(errors[0]!.message).toMatch(/permission|insufficient/i);
    expect((await getDoc(doc(db, "brands/legality/posts/post-reel"))).data()?.state).toBe("ready_for_client");
    repo.dispose();
  });
  it("an editor limited to one brand only receives that brand", async () => {
    const db = env.authenticatedContext("e", { bcd_role: "editor", bcd_brands: ["aldia"] }).firestore() as unknown as Firestore;
    const errors: Error[] = [];
    const repo = createFirestoreRepo(db, ["aldia"], (e) => errors.push(e)); await repo.ready;
    await until(() => repo.get().posts.length > 0);
    expect(repo.get().brands.map((b) => b.id)).toEqual(["aldia"]);
    expect(new Set(repo.get().posts.map((p) => p.brandId))).toEqual(new Set(["aldia"]));
    expect(errors).toEqual([]);
    repo.dispose();
  });
  it("an approver can approve through the repo but cannot create ideas", async () => {
    const db = env.authenticatedContext("a", { bcd_role: "approver", bcd_brands: ["legality"] }).firestore() as unknown as Firestore;
    const errors: Error[] = [];
    const repo = createFirestoreRepo(db, ["legality"], (e) => errors.push(e), "approver"); await repo.ready;
    await until(() => repo.get().posts.some((p) => p.id === "post-carousel"));
    repo.setPostState("post-carousel", "approved");
    await until(() => repo.get().posts.find((p) => p.id === "post-carousel")?.state === "approved");
    expect(errors).toEqual([]);
    expect(repo.get().ideas).toEqual([]);          // never listened to ideas
    expect(repo.get().posts.every((p) => ["ready_for_client", "approved", "changes_requested", "scheduled", "published"].includes(p.state))).toBe(true);
    repo.addIdea("legality", "no permitido");     // the write is attempted and rejected by the rules
    await until(() => errors.length > 0);
    expect(errors[0]!.message).toMatch(/permission|insufficient/i);
    repo.dispose();
  });
});
