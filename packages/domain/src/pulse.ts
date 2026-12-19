import type { Brand, TrendItem } from "./types";

const STOP = new Set(["the", "de", "la", "el", "en", "y", "a", "of", "and", "for", "los", "las", "un", "una", "to", "in"]);
const words = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));
const VELOCITY = { "rising-fast": 1, rising: 0.75, peaking: 0.6, steady: 0.35 } as const;

/**
 * Deterministic brand-fit baseline (0-100) with an explanation. The model pass (packages/ai) can refine it,
 * but this keeps scores explainable and reproducible, and lets two brands rank the same trend differently (D19).
 */
export function scoreTrend(brand: Brand, t: TrendItem, ctx: { topicWords?: string[]; region?: "pa" | "latam" | "world" } = {}): { score: number; why: string; hidden: boolean } {
  const text = words(`${t.title} ${t.summary}`);
  const avoid = brand.kit.avoidTopics.flatMap(words);
  const hidden = text.some((w) => avoid.includes(w)) || (t.filteredFor ?? []).includes(brand.id);
  const topic = new Set([...(ctx.topicWords ?? []), ...brand.kit.rules.flatMap((r) => words(r.text)), ...brand.kit.colors.flatMap((c) => words(c.name))]);
  const hits = text.filter((w) => topic.has(w)).length;
  const stored = t.fit[brand.id];
  const relevance = stored ?? Math.min(100, 20 + hits * 20);
  const velocity = VELOCITY[t.velocity];
  const regionBoost = ctx.region && t.region === ctx.region ? 6 : 0;
  const score = Math.max(0, Math.min(100, Math.round(relevance * 0.8 + velocity * 20 + regionBoost - (hidden ? 40 : 0))));
  const why = `${stored !== undefined ? "Topic match from the brand profile" : `${hits} topic word${hits === 1 ? "" : "s"} match`}; momentum ${t.velocity}${regionBoost ? "; in your region" : ""}${hidden ? "; filtered by the brand kit" : ""}.`;
  return { score, why, hidden };
}

export type AlertRule = { minFit: number; velocities: TrendItem["velocity"][] };
export const DEFAULT_ALERT: AlertRule = { minFit: 80, velocities: ["rising-fast"] };
/** An alert fires once per (brand, trend): `sent` holds keys already notified. */
export function alertsToSend(brand: Brand, trends: TrendItem[], sent: Set<string>, rule = DEFAULT_ALERT) {
  const out: TrendItem[] = [];
  for (const t of trends) {
    const key = `${brand.id}:${t.id}`;
    const s = scoreTrend(brand, t);
    if (!s.hidden && s.score >= rule.minFit && rule.velocities.includes(t.velocity) && !sent.has(key)) { out.push(t); sent.add(key); }
  }
  return out;
}

/** Instagram hashtag search allows 30 unique hashtags per account per 7 days: plan what to spend. */
export function planHashtagQuota(candidates: { tag: string; priority: number }[], used: { tag: string; at: number }[], now: number, limit = 30) {
  const week = 7 * 86400e3;
  const recent = new Map(used.filter((u) => now - u.at < week).map((u) => [u.tag, u.at]));
  const free = limit - recent.size;
  const pick = candidates.filter((c) => recent.has(c.tag)).map((c) => c.tag); // already-paid tags stay free to re-query
  const fresh = candidates.filter((c) => !recent.has(c.tag)).sort((a, b) => b.priority - a.priority).slice(0, Math.max(0, free)).map((c) => c.tag);
  return { query: [...pick, ...fresh], remaining: free - fresh.length };
}
