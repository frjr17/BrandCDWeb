import type { Firestore } from "firebase-admin/firestore";
import { signApprovalLink, verifyApprovalLink, linkAllows, transition, type Brand, type LinkClaims, type Post } from "@brandcd/domain";

/**
 * Approver link logic (D4). Pure functions over an admin Firestore so they run in API routes, jobs and tests.
 * Links are HMAC-signed AND recorded in `approvalLinks/{jti}` (server-only collection), so unknown, revoked and
 * expired links are all refused, and an owner can revoke one at any time.
 */
export type LinkError = "malformed" | "bad-signature" | "expired" | "revoked" | "unknown";
export type Resolved = { ok: true; claims: LinkClaims } | { ok: false; reason: LinkError };

export async function issueLink(db: Firestore, secret: string, o: { brandId: string; postIds?: string[]; createdBy: string; ttlDays?: number }) {
  const token = await signApprovalLink(secret, { brandId: o.brandId, postIds: o.postIds, ttlDays: o.ttlDays });
  const v = await verifyApprovalLink(secret, token);
  if (!v.ok) throw new Error("could not verify freshly signed link");
  await db.doc(`approvalLinks/${v.claims.jti}`).set({ brandId: o.brandId, postIds: o.postIds ?? null, createdBy: o.createdBy, exp: v.claims.exp, revoked: false, createdAt: new Date().toISOString() });
  return { token, jti: v.claims.jti, exp: v.claims.exp };
}
export const revokeLink = (db: Firestore, jti: string) => db.doc(`approvalLinks/${jti}`).update({ revoked: true });

export async function resolveLink(db: Firestore, secret: string, token: string, now = Date.now()): Promise<Resolved> {
  const v = await verifyApprovalLink(secret, token, { now });
  if (!v.ok) return v;
  const rec = await db.doc(`approvalLinks/${v.claims.jti}`).get();
  if (!rec.exists) return { ok: false, reason: "unknown" };
  if (rec.data()?.revoked) return { ok: false, reason: "revoked" };
  return { ok: true, claims: v.claims };
}

export async function waitingPosts(db: Firestore, c: LinkClaims): Promise<{ brand: Brand | null; posts: Post[] }> {
  const [b, q] = await Promise.all([db.doc(`brands/${c.brandId}`).get(), db.collection(`brands/${c.brandId}/posts`).where("state", "==", "ready_for_client").get()]);
  const posts = q.docs.map((d) => ({ ...d.data(), id: d.id, brandId: c.brandId }) as Post).filter((p) => linkAllows(c, c.brandId, p.id));
  return { brand: b.exists ? ({ ...b.data(), id: b.id } as Brand) : null, posts };
}

export type Decision = { postId: string; action: "approve" | "changes"; comments?: { atSec: number; text: string }[]; by?: string };
/** The only writes an approver link can cause: approve, request changes, comment. Never edits content. */
export async function decide(db: Firestore, c: LinkClaims, d: Decision): Promise<Post> {
  if (!linkAllows(c, c.brandId, d.postId)) throw new ApprovalError("forbidden", "Link does not cover this post");
  const ref = db.doc(`brands/${c.brandId}/posts/${d.postId}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ApprovalError("not-found", "Post not found");
    const post = { ...snap.data(), id: snap.id, brandId: c.brandId } as Post;
    if (post.state !== "ready_for_client") throw new ApprovalError("conflict", `Post is ${post.state}, not waiting for approval`);
    const next = transition(post, d.action === "approve" ? "approved" : "changes_requested");
    const comments = [...(post.comments ?? [])];
    for (const c of (d.comments ?? []).slice(0, 20)) if (c.text?.trim()) comments.push({ atSec: Math.max(0, Math.round(Number(c.atSec) || 0)), text: c.text.trim().slice(0, 1000), by: d.by ?? "Cliente" });
    tx.update(ref, JSON.parse(JSON.stringify({ state: next.state, approvedAt: next.approvedAt ?? null, comments })));
    return { ...next, comments };
  });
}
export class ApprovalError extends Error {
  constructor(public code: "forbidden" | "not-found" | "conflict", message: string) { super(message); }
}
