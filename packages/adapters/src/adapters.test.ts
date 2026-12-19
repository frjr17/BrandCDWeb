import { describe, it, expect } from "vitest";
import { POSTS, transition } from "@brandcd/domain";
import { MockPublishAdapter, createMockAdapters } from "./index";

const base = POSTS.find((p) => p.id === "post-reel")!;
const scheduled = transition(transition(base, "approved", "2026-12-16T10:00:00Z"), "scheduled");
describe("mock publish adapter", () => {
  it("refuses unapproved posts", async () => {
    await expect(new MockPublishAdapter("instagram").publish(base)).rejects.toThrow(/not approved|state is/);
  });
  it("publishes once even if retried (idempotent)", async () => {
    const a = new MockPublishAdapter("instagram");
    const r1 = await a.publish(scheduled); const r2 = await a.publish(scheduled);
    expect(r1.externalId).toBe(r2.externalId);
  });
  it("reports failures without remembering them", async () => {
    const a = new MockPublishAdapter("facebook", { failWith: "page connection expired" });
    expect((await a.publish(scheduled)).status).toBe("failed");
    expect(await a.status(`${scheduled.id}:facebook`)).toBeNull();
  });
  it("exposes mock pulse sources and threads", async () => {
    const m = createMockAdapters();
    expect((await m.pulse[0]!.collect()).length).toBeGreaterThan(0);
    expect((await m.inbox.fetchThreads("legality")).length).toBe(4);
  });
});

import { runDuePosts } from "./jobs";
describe("scheduler tick", () => {
  const mk = (over = {}) => ({ ...scheduled, scheduledAt: "2026-12-22T18:30", ...over });
  it("publishes once across repeated ticks and never without approval", async () => {
    const adapters = createMockAdapters().publish;
    const store = { done: new Map() };
    const posts = [mk(), { ...mk({ id: "unapproved" }), approvedAt: undefined }];
    const r1 = await runDuePosts("2026-12-22T18:31", posts, adapters, store);
    expect(r1.filter((x) => x.post === scheduled.id).every((x) => x.outcome === "published")).toBe(true);
    expect(r1.filter((x) => x.post === "unapproved").every((x) => x.outcome === "skipped")).toBe(true);
    const r2 = await runDuePosts("2026-12-22T18:32", posts, adapters, store);
    expect(r2.filter((x) => x.post === scheduled.id).every((x) => x.outcome === "duplicate")).toBe(true);
  });
  it("does nothing before the scheduled time", async () => {
    expect(await runDuePosts("2026-12-22T18:00", [mk()], createMockAdapters().publish, { done: new Map() })).toEqual([]);
  });
});
