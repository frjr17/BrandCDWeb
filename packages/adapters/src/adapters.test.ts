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
