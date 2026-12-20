// Runs through `npm run test:rules` (Firestore emulator).
import { initializeApp, deleteApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MockPublishAdapter, type PublishAdapter } from "@brandcd/adapters";
import { NETWORKS, type Network } from "@brandcd/domain";
import { runPublishTick } from "./publish-tick-core";

let app: App; let db: Firestore;
const NOW = "2026-12-21T09:30:00.000Z";
const adapters = (fail?: Network) => Object.fromEntries(NETWORKS.map((n) => [n, new MockPublishAdapter(n, n === fail ? { failWith: "rate limited" } : {})])) as unknown as Record<Network, PublishAdapter>;
const post = (id: string, o: Record<string, unknown> = {}) => db.doc(`brands/legality/posts/${id}`).set({ title: id, caption: "x", networks: ["instagram", "linkedin"], state: "scheduled", scheduledAt: "2026-12-21T09:00", approvedAt: "2026-12-20T10:00", ...o });
const state = async (id: string) => (await db.doc(`brands/legality/posts/${id}`).get()).data()!;

beforeAll(async () => { process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"; app = initializeApp({ projectId: "brand-cd-tick" }, "tick-test"); db = getFirestore(app); });
afterAll(async () => { await deleteApp(app); });
beforeEach(async () => { await db.recursiveDelete(db.collection("brands")); await db.doc("brands/legality").set({ name: "Legality" }); });

describe("publish tick", () => {
  it("publishes a due, approved post on every network and marks it published", async () => {
    await post("due");
    const r = await runPublishTick(db, NOW, adapters());
    expect(r).toEqual([{ post: "due", brandId: "legality", outcome: "published" }]);
    expect((await state("due")).state).toBe("published");
    expect((await db.collection("brands/legality/posts/due/publishLog").get()).size).toBe(2);
  });
  it("leaves future posts alone, and never publishes one without a current approval", async () => {
    await post("future", { scheduledAt: "2026-12-22T09:00" });
    await post("unapproved", { approvedAt: null });
    await post("edited", { editedAt: "2026-12-21T08:00" });
    const r = await runPublishTick(db, NOW, adapters());
    expect(r.map((x) => `${x.post}:${x.outcome}`).sort()).toEqual(["edited:skipped", "unapproved:skipped"]);
    for (const id of ["future", "unapproved", "edited"]) expect((await state(id)).state).toBe("scheduled");
  });
  it("two ticks at the same time publish once (claim is transactional)", async () => {
    await post("race");
    const [a, b] = await Promise.all([runPublishTick(db, NOW, adapters()), runPublishTick(db, NOW, adapters())]);
    const outcomes = [...a, ...b].filter((x) => x.post === "race").map((x) => x.outcome).sort();
    expect(outcomes.filter((o) => o === "published")).toHaveLength(1);
    expect((await state("race")).state).toBe("published");
  });
  it("a failing network marks the post failed, and a retry only re-sends the network that failed", async () => {
    await post("flaky");
    const r1 = await runPublishTick(db, NOW, adapters("linkedin"));
    expect(r1[0]).toMatchObject({ outcome: "failed" }); expect((await state("flaky")).state).toBe("failed");
    await db.doc("brands/legality/posts/flaky").update({ state: "scheduled" }); // staff retry
    const spy = adapters(); let calls: string[] = [];
    for (const n of NETWORKS) { const orig = spy[n].publish.bind(spy[n]); spy[n].publish = async (p) => { calls.push(n); return orig(p); }; }
    const r2 = await runPublishTick(db, NOW, spy);
    expect(r2[0]).toMatchObject({ outcome: "published" }); expect(calls).toEqual(["linkedin"]); // instagram was already live
    calls = [];
  });
});
