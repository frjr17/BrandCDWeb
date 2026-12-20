import type { Firestore } from "firebase-admin/firestore";
import type { PulseSource } from "@brandcd/adapters";
import { DEFAULT_ALERT, scoreTrend, type Brand, type TrendItem } from "@brandcd/domain";

/**
 * Pulse collector job (D18/D19). For every source: retry with backoff, stop at rate limits, and never let one
 * failing source stop the others. Items are normalized into `pulseTrends` (with an hourly history point), then
 * scored per brand into `brands/{id}/trends/{trendId}` and alerts are created once per (brand, trend).
 */
export type SourceStatus = { id: string; status: "ok" | "down"; count: number; attempts: number; error?: string };
type Opts = { now?: Date; retries?: number; sleep?: (ms: number) => Promise<void> };
const RATE_LIMITED = /429|rate.?limit|quota/i;

export async function collectOne(src: PulseSource, retries: number, sleep: (ms: number) => Promise<void>): Promise<{ items: TrendItem[]; status: SourceStatus }> {
  let last = "";
  for (let attempt = 1; attempt <= retries; attempt++) {
    try { const items = await src.collect(); return { items, status: { id: src.id, status: "ok", count: items.length, attempts: attempt } }; }
    catch (e) {
      last = (e as Error).message.slice(0, 300);
      if (RATE_LIMITED.test(last) || attempt === retries) return { items: [], status: { id: src.id, status: "down", count: 0, attempts: attempt, error: last } };
      await sleep(500 * 2 ** (attempt - 1));
    }
  }
  return { items: [], status: { id: src.id, status: "down", count: 0, attempts: retries, error: last } };
}

export async function runPulseCollect(db: Firestore, sources: PulseSource[], o: Opts = {}) {
  const now = o.now ?? new Date(), iso = now.toISOString();
  const hour = iso.slice(0, 13);
  const results = await Promise.all(sources.map((s) => collectOne(s, o.retries ?? 3, o.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))))));
  for (const r of results) {
    const ref = db.doc(`pulseSources/${r.status.id}`);
    await ref.set({ ...r.status, checkedAt: iso, ...(r.status.status === "ok" ? { lastOkAt: iso, error: null } : {}) }, { merge: true });
  }
  const byId = new Map<string, TrendItem>();
  for (const r of results) for (const t of r.items) byId.set(t.id, t);
  const trends = [...byId.values()];

  for (const t of trends) {
    const ref = db.doc(`pulseTrends/${t.id}`);
    const prev = await ref.get();
    await ref.set({ ...JSON.parse(JSON.stringify(t)), firstSeenAt: prev.data()?.firstSeenAt ?? iso, seenAt: iso }, { merge: true });
    await ref.collection("history").doc(hour).set({ at: iso, velocity: t.velocity, point: t.series.at(-1) ?? null });
  }

  const brands = (await db.collection("brands").get()).docs.map((d) => ({ ...d.data(), id: d.id }) as Brand);
  let alerts = 0;
  for (const b of brands) {
    for (const t of trends) {
      const s = scoreTrend(b, t);
      await db.doc(`brands/${b.id}/trends/${t.id}`).set({ ...JSON.parse(JSON.stringify(t)), fit: { [b.id]: s.score }, why: { [b.id]: s.why }, hidden: s.hidden, brandId: b.id, scoredAt: iso });
      if (!s.hidden && s.score >= DEFAULT_ALERT.minFit && DEFAULT_ALERT.velocities.includes(t.velocity)) {
        try { await db.doc(`brands/${b.id}/pulseAlerts/${t.id}`).create({ trendId: t.id, title: t.title, score: s.score, createdAt: iso, read: false }); alerts++; }
        catch (e) { if ((e as { code?: number }).code !== 6) throw e; } // 6 = ALREADY_EXISTS: alerted before, stay quiet
      }
    }
  }
  return { sources: results.map((r) => r.status), trends: trends.length, brands: brands.length, newAlerts: alerts };
}
