// Runs through `npm run test:rules` (Firestore emulator).
import { initializeApp, deleteApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POSTS, signApprovalLink } from "@brandcd/domain";
import { decide, issueLink, resolveLink, revokeLink, waitingPosts } from "./approval-core";

const SECRET = "s".repeat(48);
let app: App; let db: Firestore;
beforeAll(async () => {
  process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
  app = initializeApp({ projectId: "brand-cd-approval" }, "approval-test"); db = getFirestore(app);
  for (const p of POSTS) await db.doc(`brands/${p.brandId}/posts/${p.id}`).set(JSON.parse(JSON.stringify(p)));
  await db.doc("brands/legality").set({ name: "Legality Panamá" });
});
afterAll(async () => { await deleteApp(app); });

describe("approval links end to end", () => {
  it("issues a link, lists only waiting posts of that brand, and approves with a comment", async () => {
    const { token } = await issueLink(db, SECRET, { brandId: "legality", createdBy: "u1" });
    const r = await resolveLink(db, SECRET, token); expect(r.ok).toBe(true); if (!r.ok) return;
    const { posts, brand } = await waitingPosts(db, r.claims);
    expect(brand?.name).toBe("Legality Panamá");
    expect(posts.map((p) => p.id).sort()).toEqual(["post-advisors", "post-carousel", "post-reel"]);
    const done = await decide(db, r.claims, { postId: "post-reel", action: "approve", comments: [{ atSec: 12.4, text: "Se ve bien" }] });
    expect(done.state).toBe("approved"); expect(done.comments?.at(-1)).toMatchObject({ atSec: 12, text: "Se ve bien" });
    const stored = (await db.doc("brands/legality/posts/post-reel").get()).data()!;
    expect(stored.state).toBe("approved"); expect(stored.approvedAt).toBeTruthy();
  });
  it("cannot decide twice, nor on a post outside the link", async () => {
    const { token } = await issueLink(db, SECRET, { brandId: "legality", postIds: ["post-carousel"], createdBy: "u1" });
    const r = await resolveLink(db, SECRET, token); if (!r.ok) throw new Error("x");
    await expect(decide(db, r.claims, { postId: "post-advisors", action: "approve" })).rejects.toMatchObject({ code: "forbidden" });
    await decide(db, r.claims, { postId: "post-carousel", action: "changes" });
    await expect(decide(db, r.claims, { postId: "post-carousel", action: "approve" })).rejects.toMatchObject({ code: "conflict" });
  });
  it("refuses forged, unknown (validly signed but never issued), revoked and expired links", async () => {
    const forged = (await signApprovalLink(SECRET, { brandId: "legality" }));
    expect(await resolveLink(db, SECRET, forged)).toEqual({ ok: false, reason: "unknown" });
    expect(await resolveLink(db, "x".repeat(48), forged)).toEqual({ ok: false, reason: "bad-signature" });
    const { token, jti } = await issueLink(db, SECRET, { brandId: "legality", createdBy: "u1" });
    await revokeLink(db, jti);
    expect(await resolveLink(db, SECRET, token)).toEqual({ ok: false, reason: "revoked" });
    const { token: t2 } = await issueLink(db, SECRET, { brandId: "legality", createdBy: "u1", ttlDays: 1 });
    expect(await resolveLink(db, SECRET, t2, Date.now() + 2 * 86400e3)).toEqual({ ok: false, reason: "expired" });
  });
  it("a link for one brand never lists another brand's posts", async () => {
    const { token } = await issueLink(db, SECRET, { brandId: "aldia", createdBy: "u1" });
    const r = await resolveLink(db, SECRET, token); if (!r.ok) throw new Error("x");
    expect((await waitingPosts(db, r.claims)).posts).toEqual([]);
  });
});
