// Runs through `npm run test:rules` (Firestore emulator).
import { initializeApp, deleteApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Job } from "@brandcd/domain";
import { FirestoreQueue, STALE_RUNNING_MS } from "./cloud";
import { drain } from "./jobs";
import { MockTranscription } from "./transcribe";

let app: App; let db: Firestore;
let clock = new Date("2026-12-20T10:00:00Z");
const queue = () => new FirestoreQueue(db, () => clock);
const input = { type: "autoedit", autoedit: { clipId: "c1", clipPath: "brands/legality/footage/a.mp4", aspect: "9:16", maxSec: 45, lang: "es" } };
const put = (id: string, o: Record<string, unknown> = {}) => db.doc(`brands/legality/jobs/${id}`).set({ ...input, status: "queued", attempts: 0, createdAt: "2026-12-20T09:00:00Z", ...o });
const get = async (id: string) => (await db.doc(`brands/legality/jobs/${id}`).get()).data()!;

beforeAll(() => { process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"; app = initializeApp({ projectId: "brand-cd-worker" }, "worker-test"); db = getFirestore(app); });
afterAll(async () => { await deleteApp(app); });
beforeEach(async () => { clock = new Date("2026-12-20T10:00:00Z"); await db.recursiveDelete(db.collection("brands")); await db.doc("brands/legality").set({ name: "L" }); });

describe("Firestore job queue", () => {
  it("two workers never claim the same job", async () => {
    await put("j1");
    const claims = await Promise.all([queue().claim(), queue().claim(), queue().claim()]);
    expect(claims.filter(Boolean)).toHaveLength(1);
    expect(await get("j1")).toMatchObject({ status: "running", attempts: 1 });
  });
  it("completes with a result and progress", async () => {
    await put("j2"); const q = queue(); const j = (await q.claim())!;
    await q.update(j, { step: "render", progress: 0.5 }); expect(await get("j2")).toMatchObject({ step: "render", progress: 0.5 });
    await q.complete(j, { durationSec: 12 }); expect(await get("j2")).toMatchObject({ status: "done", result: { durationSec: 12 } });
    expect(await q.claim()).toBeNull();
  });
  it("a failed job goes back to the queue while attempts remain, and stays failed after", async () => {
    await put("j3"); const q = queue(); const j = (await q.claim())!;
    await q.fail(j, "boom", true); expect(await get("j3")).toMatchObject({ status: "queued", error: "boom" });
    const again = (await q.claim())!; expect(again.attempts).toBe(2);
    await q.fail(again, "boom2", false); expect(await get("j3")).toMatchObject({ status: "failed" });
    expect(await q.claim()).toBeNull();
  });
  it("takes over a job whose worker died (running longer than the stale window)", async () => {
    await put("j4"); const q = queue(); await q.claim();
    expect(await q.claim()).toBeNull();                                   // still fresh: leave it alone
    clock = new Date(clock.getTime() + STALE_RUNNING_MS + 1000);
    const taken = await q.claim(); expect(taken?.id).toBe("j4"); expect(taken?.attempts).toBe(2);
  });
  it("drain ends a job that cannot run as failed with the reason, and never loops", async () => {
    await put("j5", { autoedit: { ...input.autoedit, clipPath: "brands/aldia/x.mp4" } });
    const files = { async download() { throw new Error("unused"); }, async upload() {} };
    expect(await drain(queue(), { files, transcriber: new MockTranscription({ language: "es", segments: [] }) })).toBe(1);
    expect(await get("j5")).toMatchObject({ status: "failed" }); expect((await get("j5")).error).toMatch(/outside the brand folder/);
  });
});
