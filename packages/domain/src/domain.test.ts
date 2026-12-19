import { describe, it, expect } from "vitest";
import { BRANDS, POSTS, checkText, transition, canPublish, edit, createMemoryRepo, hasBlockers, detectClaims } from "./index";

const legality = BRANDS[0]!;
describe("brand rules check", () => {
  it("flags the canvas case “¡Agende hoy!”", () => {
    const c = checkText(legality, "¡Agende hoy! La disponibilidad depende de la normativa vigente y de cada caso.");
    expect(hasBlockers(c)).toBe(true);
    expect(c.find((x) => x.id === "excl")?.severity).toBe("fix");
  });
  it("passes a clean caption with the required note", () => {
    const c = checkText(legality, "Agende su consulta. La disponibilidad depende de la normativa vigente y de cada caso.");
    expect(hasBlockers(c)).toBe(false);
  });
  it("detects a missing required note and emoji", () => {
    const c = checkText(legality, "Hola 😀");
    expect(c.map((x) => x.id)).toEqual(expect.arrayContaining(["emoji"]));
    expect(hasBlockers(c)).toBe(true);
  });
  it("detects eligibility claims", () => { expect(detectClaims("No hay una edad mínima, 65 años")).toHaveLength(1); });
});
describe("post state machine", () => {
  const base = POSTS.find((p) => p.id === "post-reel")!;
  it("rejects invalid transitions", () => { expect(() => transition(base, "published")).toThrow(); });
  it("never publishes without current approval", () => {
    const approved = transition(base, "approved", "2026-12-16T10:00:00Z");
    const sched = transition(approved, "scheduled");
    expect(canPublish(sched).ok).toBe(true);
    const edited = edit(sched, { caption: "x" }, "2026-12-16T11:00:00Z");
    expect(edited.state).toBe("draft");
    expect(canPublish(edited).ok).toBe(false);
    expect(canPublish({ ...sched, approvedAt: undefined }).ok).toBe(false);
  });
});
describe("memory repo", () => {
  it("notifies subscribers", () => {
    const r = createMemoryRepo(); let calls = 0; r.subscribe(() => calls++);
    r.addIdea("legality", "x"); r.setPostState("post-reel", "approved");
    expect(calls).toBe(2);
    expect(r.get().posts.find((p) => p.id === "post-reel")?.state).toBe("approved");
  });
});
