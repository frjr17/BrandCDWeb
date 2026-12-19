import { describe, it, expect } from "vitest";
import { BRANDS, TRENDS, scoreTrend, alertsToSend, planHashtagQuota } from "./index";

const [legality, , ledger] = [BRANDS[0]!, BRANDS[1]!, BRANDS[2]!];
describe("pulse scoring", () => {
  it("ranks the same trend differently for two brands, with an explanation", () => {
    const t = TRENDS[0]!;
    const a = scoreTrend(legality, t), b = scoreTrend(ledger, t);
    expect(a.score).toBeGreaterThan(b.score + 40);
    expect(a.why.length).toBeGreaterThan(10);
  });
  it("hides items the brand kit filters out", () => {
    const hidden = TRENDS.filter((t) => scoreTrend(legality, t).hidden);
    expect(hidden.length).toBe(9);
  });
});
describe("alerts", () => {
  it("fires once per trend and never for hidden ones", () => {
    const sent = new Set<string>();
    const first = alertsToSend(legality, TRENDS, sent);
    expect(first.map((t) => t.id)).toEqual(["t1"]);
    expect(alertsToSend(legality, TRENDS, sent)).toEqual([]);
  });
});
describe("instagram hashtag quota", () => {
  it("never exceeds 30 unique tags per 7 days and keeps re-querying paid ones", () => {
    const now = Date.UTC(2026, 11, 16);
    const used = Array.from({ length: 28 }, (_, i) => ({ tag: `old${i}`, at: now - 86400e3 }));
    const cands = [{ tag: "old1", priority: 1 }, { tag: "a", priority: 5 }, { tag: "b", priority: 9 }, { tag: "c", priority: 7 }];
    const r = planHashtagQuota(cands, used, now);
    expect(r.query).toEqual(["old1", "b", "c"]);
    expect(r.remaining).toBe(0);
  });
  it("frees quota after 7 days", () => {
    const now = Date.UTC(2026, 11, 16);
    const used = Array.from({ length: 30 }, (_, i) => ({ tag: `o${i}`, at: now - 8 * 86400e3 }));
    expect(planHashtagQuota([{ tag: "x", priority: 1 }], used, now).query).toEqual(["x"]);
  });
});
