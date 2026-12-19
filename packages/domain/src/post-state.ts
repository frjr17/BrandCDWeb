import type { Post, PostState } from "./types";

const NEXT: Record<PostState, PostState[]> = {
  draft: ["needs_check"],
  needs_check: ["draft", "ready_for_client"],
  ready_for_client: ["approved", "changes_requested", "draft"],
  changes_requested: ["draft", "needs_check"],
  approved: ["scheduled", "draft"],
  scheduled: ["publishing", "on_hold", "draft"],
  on_hold: ["scheduled", "draft"],
  publishing: ["published", "failed"],
  failed: ["scheduled", "draft"],
  published: [],
};
export const canTransition = (from: PostState, to: PostState) => NEXT[from].includes(to);

export function transition(post: Post, to: PostState, now = new Date().toISOString()): Post {
  if (!canTransition(post.state, to)) throw new Error(`Invalid transition ${post.state} -> ${to}`);
  const next: Post = { ...post, state: to };
  if (to === "approved") next.approvedAt = now;
  if (to === "draft") next.editedAt = now;
  return next;
}
/** Editing an approved/scheduled post invalidates its approval. */
export function edit(post: Post, patch: Partial<Post>, now = new Date().toISOString()): Post {
  const wasApproved = ["approved", "scheduled", "on_hold"].includes(post.state);
  return { ...post, ...patch, editedAt: now, state: wasApproved ? "draft" : post.state, approvedAt: wasApproved ? undefined : post.approvedAt };
}
/** Publish gate: nothing goes out without a current approval. */
export function canPublish(post: Post): { ok: boolean; reason?: string } {
  if (post.state !== "scheduled") return { ok: false, reason: `state is ${post.state}` };
  if (!post.approvedAt) return { ok: false, reason: "not approved" };
  if (post.editedAt && post.editedAt > post.approvedAt) return { ok: false, reason: "edited after approval" };
  return { ok: true };
}
