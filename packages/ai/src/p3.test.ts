import { describe, expect, it } from "vitest";
import { BRANDS } from "@brandcd/domain";
import { MockProvider, PLAN_TOLERANCE, PROMPT_VERSIONS, brandCheck, planDeviation, planMonth, suggestProposals, topicShares, type PlanItem } from "./index";

const legality = BRANDS.find((b) => b.id === "legality")!;
const note = legality.kit.requiredNotes[0] ?? "";
const good = (kind: string) => ({ kind, title: `Requisitos de visa ${kind}`, hook: "Usted puede verificar los requisitos vigentes.", description: `Consulte su caso con un abogado. ${note}`, face: kind === "reel" });
const three = ["reel", "carousel", "text"].map(good);
const queue = (...replies: string[]) => { let i = 0; return new MockProvider(() => replies[Math.min(i++, replies.length - 1)]!); };

describe("proposals obey the brand's voice", () => {
  it("returns 3 passing proposals untouched", async () => {
    const r = await suggestProposals(queue(JSON.stringify({ proposals: three })), legality, { title: "Visa" });
    expect(r).toHaveLength(3); expect(r.every((p) => !p.blocked)).toBe(true);
  });
  it("retries once with the exact violations, then keeps the fixed version", async () => {
    const bad = three.map((p) => ({ ...p, hook: "¡Agende hoy! Tú puedes 😀" }));
    let prompt = "";
    const llm = { id: "mock" as const, calls: 0, async complete(req: { prompt: string }) { prompt = req.prompt; this.calls++; return { text: JSON.stringify({ proposals: this.calls === 1 ? bad : three }), provider: "mock" as const, model: "m" }; } };
    const r = await suggestProposals(llm, legality, { title: "Visa" });
    expect(llm.calls).toBe(2); expect(prompt).toContain("broke rules"); expect(r.every((p) => !p.blocked)).toBe(true);
  });
  it("flags what still breaks after the retry instead of dropping it", async () => {
    const bad = three.map((p) => ({ ...p, hook: "¡Agende hoy!" }));
    const r = await suggestProposals(queue(JSON.stringify({ proposals: bad })), legality, { title: "Visa" });
    expect(r.every((p) => p.blocked)).toBe(true);
  });
});

describe("rule check fixtures (the canvas cases)", () => {
  const cases: [string, string, boolean][] = [
    ["¡Agende hoy!", "exclamation", true],
    ["Agende su consulta. " + note, "clean", false],
    ["Si tú quieres, hoy mismo", "tuteo", true],
    ["Le garantizamos el resultado 😀", "emoji", true],
  ];
  for (const [text, label, blocked] of cases) it(`${label}: ${JSON.stringify(text.slice(0, 30))}`, async () => {
    expect((await brandCheck(new MockProvider(), legality, text)).blocked).toBe(blocked);
  });
});

describe("month plan", () => {
  const topics = [{ id: "visas", share: 40 }, { id: "business", share: 25 }, { id: "trust", share: 20 }, { id: "dates", share: 15 }];
  const mk = (counts: number[]): PlanItem[] => counts.flatMap((n, ti) => Array.from({ length: n }, (_, k) => ({ week: k % 4, day: k % 7, topic: topics[ti]!.id, kind: "reel" as const, network: "instagram" as const, title: `Tema ${ti}-${k}` })));
  const input = { goal: 20, topics, rhythm: [{ network: "instagram", perWeek: 3 }] };
  it("accepts a plan within ±5 points", async () => {
    const r = await planMonth(queue(JSON.stringify({ items: mk([8, 5, 4, 3]) })), legality, input);
    expect(r.deviation).toBe(0); expect(r.withinTolerance).toBe(true);
  });
  it("asks again when the shares are off and keeps the better plan", async () => {
    const r = await planMonth(queue(JSON.stringify({ items: mk([14, 2, 2, 2]) }), JSON.stringify({ items: mk([8, 5, 4, 3]) })), legality, input);
    expect(r.withinTolerance).toBe(true);
  });
  it("reports the deviation when it cannot reach the target", async () => {
    const r = await planMonth(queue(JSON.stringify({ items: mk([14, 2, 2, 2]) })), legality, input);
    expect(r.withinTolerance).toBe(false); expect(r.deviation).toBeGreaterThan(PLAN_TOLERANCE);
  });
  it("computes shares", () => { expect(topicShares(mk([2, 2]), topics.slice(0, 2))).toEqual({ visas: 50, business: 50 }); expect(planDeviation(mk([1, 1]), [{ id: "visas", share: 50 }, { id: "business", share: 50 }])).toBe(0); });
});
it("prompt versions are named", () => { expect(Object.values(PROMPT_VERSIONS).every((v) => /@\d+$/.test(v))).toBe(true); });
