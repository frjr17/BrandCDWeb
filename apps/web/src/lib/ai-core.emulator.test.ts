// Runs through `npm run test:rules` (Firestore emulator).
import { initializeApp, deleteApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BRANDS } from "@brandcd/domain";
import { MockProvider } from "@brandcd/ai";
import { AiError, monthKey, monthUsage, runAiTask } from "./ai-core";

let app: App; let db: Firestore;
const owner = { uid: "o1", member: { role: "owner" as const, brandIds: "all" as const } };
const editorAldia = { uid: "e1", member: { role: "editor" as const, brandIds: ["aldia"] } };
const approver = { uid: "a1", member: { role: "approver" as const, brandIds: ["legality"] } };
const NOW = new Date("2026-12-19T12:00:00Z");
const ideasReply = () => JSON.stringify({ ideas: [{ title: "Tres errores al renovar", note: "n", source: "ai-evergreen" }] });
const llm = (reply: () => string) => new MockProvider(() => reply());
// MockProvider reports no usage, so wrap it to bill tokens deterministically.
const billed = (tokens: number, reply: () => string) => ({ id: "claude" as const, async complete() { return { text: reply(), provider: "claude" as const, model: "test-model", usage: { input: tokens, output: 0 } }; } });

beforeAll(async () => {
  process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
  app = initializeApp({ projectId: "brand-cd-ai" }, "ai-test"); db = getFirestore(app);
  for (const b of BRANDS) await db.doc(`brands/${b.id}`).set(JSON.parse(JSON.stringify(b)));
});
afterAll(async () => { await deleteApp(app); });

describe("server AI tasks", () => {
  it("returns ideas, records usage and writes a log line", async () => {
    const out = await runAiTask({ db, env: {}, provider: billed(120, ideasReply), now: NOW }, "ideas", owner, { brandId: "legality" });
    expect((out.result as { ideas: unknown[] }).ideas).toHaveLength(1);
    expect(out.usage.tokens).toBe(120);
    expect((await monthUsage(db, "legality", {}, NOW)).tokens).toBe(120);
    const log = await db.collection("brands/legality/aiLog").get();
    expect(log.docs[0]!.data()).toMatchObject({ task: "ideas", model: "test-model", tokens: 120, by: "o1" });
  });
  it("refuses an approver, and an editor on another brand", async () => {
    await expect(runAiTask({ db, env: {}, provider: llm(ideasReply) }, "ideas", approver, { brandId: "legality" })).rejects.toMatchObject({ status: 403 });
    await expect(runAiTask({ db, env: {}, provider: llm(ideasReply) }, "ideas", editorAldia, { brandId: "legality" })).rejects.toMatchObject({ status: 403 });
  });
  it("stops once the monthly budget is spent, and a new month starts clean", async () => {
    const env = { AI_MONTHLY_TOKEN_BUDGET: "100" };
    await runAiTask({ db, env, provider: billed(150, ideasReply), now: NOW }, "ideas", owner, { brandId: "aldia" }); // overshoots, allowed once
    await expect(runAiTask({ db, env, provider: billed(1, ideasReply), now: NOW }, "ideas", owner, { brandId: "aldia" })).rejects.toMatchObject({ status: 429, code: "budget-exceeded" });
    const next = new Date("2027-01-02T00:00:00Z");
    await expect(runAiTask({ db, env, provider: billed(1, ideasReply), now: next }, "ideas", owner, { brandId: "aldia" })).resolves.toBeTruthy();
    expect(monthKey(next)).toBe("2027-01");
  });
  it("brand-check flags the canvas case and never needs the model to block", async () => {
    const out = await runAiTask({ db, env: {}, provider: llm(() => "{}"), now: NOW }, "brand-check", owner, { brandId: "legality", text: "¡Agende hoy! Ganamos todos los casos 😀" });
    const r = out.result as { blocked: boolean; checks: { kind: string }[] };
    expect(r.blocked).toBe(true);
    expect(r.checks.length).toBeGreaterThan(0);
  });
  it("brand-kit returns a null kit (manual editing) when the model output is unusable", async () => {
    const out = await runAiTask({ db, env: {}, provider: llm(() => "not json"), now: NOW }, "brand-kit", owner, { brandId: "legality", text: "Guía de marca" });
    expect((out.result as { kit: unknown }).kit).toBeNull();
  });
  it("rejects empty, oversized and unknown requests", async () => {
    const e = (p: Promise<unknown>) => p.catch((x: AiError) => x.status);
    expect(await e(runAiTask({ db, env: {}, provider: llm(() => "{}") }, "brand-check", owner, { brandId: "legality", text: "  " }))).toBe(400);
    expect(await e(runAiTask({ db, env: {}, provider: llm(() => "{}") }, "brand-kit", owner, { brandId: "legality", text: "x".repeat(40_001) }))).toBe(413);
    expect(await e(runAiTask({ db, env: {}, provider: llm(() => "{}") }, "nope" as never, owner, { brandId: "legality", text: "x" }))).toBe(404);
  });
});
