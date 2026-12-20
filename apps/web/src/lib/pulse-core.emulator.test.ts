// Runs through `npm run test:rules` (Firestore emulator).
import { initializeApp, deleteApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PulseSource } from "@brandcd/adapters";
import { BRANDS, TRENDS, type TrendItem } from "@brandcd/domain";
import { collectOne, runPulseCollect } from "./pulse-core";

let app: App; let db: Firestore;
const src = (id: string, f: () => Promise<TrendItem[]>): PulseSource => ({ id, collect: f });
const hot: TrendItem = { ...TRENDS[0]!, id: "hot-1", velocity: "rising-fast", fit: { legality: 95, aldia: 10, pocketledger: 10 }, filteredFor: [] };
const noSleep = async () => {};
const at = (s: string) => new Date(s);

beforeAll(async () => { process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"; app = initializeApp({ projectId: "brand-cd-pulse" }, "pulse-test"); db = getFirestore(app); });
afterAll(async () => { await deleteApp(app); });
beforeEach(async () => { await db.recursiveDelete(db.collection("brands")); await db.recursiveDelete(db.collection("pulseTrends")); await db.recursiveDelete(db.collection("pulseSources"));
  for (const b of BRANDS) await db.doc(`brands/${b.id}`).set(JSON.parse(JSON.stringify(b))); });

describe("collectOne", () => {
  it("retries transient errors with backoff and then succeeds", async () => {
    let n = 0; const waits: number[] = [];
    const r = await collectOne(src("gdelt", async () => { if (++n < 3) throw new Error("503 upstream"); return [hot]; }), 3, async (ms) => { waits.push(ms); });
    expect(r.status).toMatchObject({ status: "ok", attempts: 3, count: 1 }); expect(waits).toEqual([500, 1000]);
  });
  it("gives up at once on a rate limit (retrying would burn the quota)", async () => {
    let n = 0;
    const r = await collectOne(src("instagram-hashtags", async () => { n++; throw new Error("429 rate limit exceeded"); }), 3, noSleep);
    expect(n).toBe(1); expect(r.status).toMatchObject({ status: "down", attempts: 1 });
  });
});

describe("pulse collect", () => {
  it("one source down does not stop the others, and its status is recorded", async () => {
    const r = await runPulseCollect(db, [src("gdelt", async () => [hot]), src("youtube", async () => { throw new Error("boom"); })], { now: at("2026-12-20T10:00:00Z"), retries: 1, sleep: noSleep });
    expect(r.sources.map((s) => `${s.id}:${s.status}`)).toEqual(["gdelt:ok", "youtube:down"]);
    expect((await db.doc("pulseSources/youtube").get()).data()).toMatchObject({ status: "down", error: "boom" });
    expect((await db.doc("pulseSources/gdelt").get()).data()).toMatchObject({ status: "ok", lastOkAt: "2026-12-20T10:00:00.000Z" });
  });
  it("ranks the same trend differently for two brands, with an explanation", async () => {
    await runPulseCollect(db, [src("gdelt", async () => [hot])], { now: at("2026-12-20T10:00:00Z"), sleep: noSleep });
    const l = (await db.doc("brands/legality/trends/hot-1").get()).data()!; const a = (await db.doc("brands/aldia/trends/hot-1").get()).data()!;
    expect(l.fit.legality).toBeGreaterThan(a.fit.aldia); expect(l.why.legality).toBeTruthy();
  });
  it("alerts once per brand and trend, even across runs; keeps one history point per hour", async () => {
    const s = [src("gdelt", async () => [hot])];
    const r1 = await runPulseCollect(db, s, { now: at("2026-12-20T10:05:00Z"), sleep: noSleep });
    const r2 = await runPulseCollect(db, s, { now: at("2026-12-20T10:35:00Z"), sleep: noSleep });
    const r3 = await runPulseCollect(db, s, { now: at("2026-12-20T11:05:00Z"), sleep: noSleep });
    expect(r1.newAlerts).toBeGreaterThan(0); expect(r2.newAlerts).toBe(0); expect(r3.newAlerts).toBe(0);
    expect((await db.collection("brands/legality/pulseAlerts").get()).size).toBe(1);
    expect((await db.collection("pulseTrends/hot-1/history").get()).size).toBe(2);             // 10h and 11h
    expect((await db.doc("pulseTrends/hot-1").get()).data()!.firstSeenAt).toBe("2026-12-20T10:05:00.000Z");
  });
});
