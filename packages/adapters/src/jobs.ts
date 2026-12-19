import { canPublish, type Network, type Post } from "@brandcd/domain";
import type { PublishAdapter, PublishResult } from "./index";

export type JobStore = { done: Map<string, PublishResult> };
export type DueResult = { post: string; network: Network; outcome: "published" | "skipped" | "failed" | "duplicate"; detail?: string };

/**
 * Scheduler tick (D20). Idempotent: a (post, network) pair is attempted once successfully, and a retry first asks the
 * network whether it already has the post. Posts without a current approval are skipped, never published.
 */
export async function runDuePosts(now: string, posts: Post[], adapters: Record<Network, PublishAdapter>, store: JobStore): Promise<DueResult[]> {
  const out: DueResult[] = [];
  for (const p of posts) {
    if (!p.scheduledAt || p.scheduledAt > now || p.state !== "scheduled") continue;
    const gate = canPublish(p);
    for (const n of p.networks) {
      const key = `${p.id}:${n}`;
      if (!gate.ok) { out.push({ post: p.id, network: n, outcome: "skipped", detail: gate.reason }); continue; }
      if (store.done.has(key)) { out.push({ post: p.id, network: n, outcome: "duplicate" }); continue; }
      const existing = await adapters[n].status(key);
      if (existing) { store.done.set(key, existing); out.push({ post: p.id, network: n, outcome: "duplicate" }); continue; }
      try {
        const r = await adapters[n].publish(p);
        if (r.status === "failed") out.push({ post: p.id, network: n, outcome: "failed", detail: r.error });
        else { store.done.set(key, r); out.push({ post: p.id, network: n, outcome: "published" }); }
      } catch (e) { out.push({ post: p.id, network: n, outcome: "failed", detail: (e as Error).message }); }
    }
  }
  return out;
}
