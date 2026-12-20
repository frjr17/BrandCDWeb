import type { Firestore } from "firebase-admin/firestore";
import type { PublishAdapter, PublishResult } from "@brandcd/adapters";
import { canPublish, NETWORKS, type Network, type Post } from "@brandcd/domain";

/**
 * Scheduler tick (D20) over Firestore. Safe to run from several instances at once and to retry:
 *  1. a due post is CLAIMED in a transaction (scheduled -> publishing), so two ticks never take the same post;
 *  2. each network's outcome is stored in `publishLog/{network}`, and a network already live is never published again;
 *  3. nothing is published unless `canPublish` passes at claim time (current approval, not edited since).
 * A post ends `published` when every network is live, otherwise `failed` (staff can retry: failed -> scheduled).
 */
export type TickResult = { post: string; brandId: string; outcome: "published" | "failed" | "skipped" | "claimed-elsewhere"; detail?: string };

export async function runPublishTick(db: Firestore, nowIso: string, adapters: Record<Network, PublishAdapter>): Promise<TickResult[]> {
  const now = nowIso.slice(0, 16);
  const out: TickResult[] = [];
  const brands = await db.collection("brands").select().get();
  for (const b of brands.docs) {
    const due = await db.collection(`brands/${b.id}/posts`).where("state", "==", "scheduled").get();
    for (const d of due.docs) {
      const p = { ...d.data(), id: d.id, brandId: b.id } as Post;
      if (!p.scheduledAt || p.scheduledAt > now) continue;
      const gate = canPublish(p);
      if (!gate.ok) { out.push({ post: p.id, brandId: b.id, outcome: "skipped", detail: gate.reason }); continue; }
      const claimed = await db.runTransaction(async (tx) => {
        const cur = await tx.get(d.ref);
        if (cur.data()?.state !== "scheduled") return false;
        tx.update(d.ref, { state: "publishing", publishingAt: nowIso });
        return true;
      });
      if (!claimed) { out.push({ post: p.id, brandId: b.id, outcome: "claimed-elsewhere" }); continue; }

      const errors: string[] = [];
      for (const n of p.networks.filter((x) => NETWORKS.includes(x))) {
        const logRef = d.ref.collection("publishLog").doc(n);
        const prior = (await logRef.get()).data() as PublishResult | undefined;
        if (prior?.status === "live") continue; // already out on this network: never twice
        try {
          const r = await adapters[n].publish({ ...p, state: "scheduled" }); // the gate above was checked on the live record
          await logRef.set({ ...r, at: nowIso });
          if (r.status === "failed") errors.push(`${n}: ${r.error ?? "failed"}`);
        } catch (e) {
          errors.push(`${n}: ${(e as Error).message}`);
          await logRef.set({ network: n, status: "failed", error: (e as Error).message, at: nowIso });
        }
      }
      if (errors.length === 0) { await d.ref.update({ state: "published", publishedAt: nowIso, failure: null }); out.push({ post: p.id, brandId: b.id, outcome: "published" }); }
      else { await d.ref.update({ state: "failed", failure: errors.join("; ") }); out.push({ post: p.id, brandId: b.id, outcome: "failed", detail: errors.join("; ") }); }
    }
  }
  return out;
}
