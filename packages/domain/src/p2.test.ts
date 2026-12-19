import { describe, it, expect } from "vitest";
import { can, canSeeBrand, signApprovalLink, verifyApprovalLink, linkAllows } from "./index";

const S = "x".repeat(40);
describe("roles (D6)", () => {
  it("approver can only approve and comment", () => {
    expect(can("approver", "post.approve")).toBe(true);
    for (const a of ["post.edit", "inbox.reply", "brandkit.edit", "insights.read", "post.schedule", "member.invite"] as const) expect(can("approver", a)).toBe(false);
  });
  it("editor cannot invite, bill or delete brands; owner can", () => {
    for (const a of ["member.invite", "billing.manage", "brand.delete"] as const) { expect(can("editor", a)).toBe(false); expect(can("owner", a)).toBe(true); }
    expect(can("editor", "post.edit")).toBe(true);
  });
  it("brand scope", () => { expect(canSeeBrand({ role: "approver", brandIds: ["legality"] }, "aldia")).toBe(false); expect(canSeeBrand({ role: "editor", brandIds: "all" }, "aldia")).toBe(true); });
});
describe("approval links", () => {
  it("round-trips, scopes to a brand and rejects tampering", async () => {
    const t = await signApprovalLink(S, { brandId: "legality", postIds: ["p1"] });
    const v = await verifyApprovalLink(S, t);
    expect(v.ok && linkAllows(v.claims, "legality", "p1")).toBe(true);
    expect(v.ok && linkAllows(v.claims, "aldia", "p1")).toBe(false);
    expect(v.ok && linkAllows(v.claims, "legality", "p2")).toBe(false);
    const [b, s] = t.split(".");
    const forged = `${btoa(JSON.stringify({ jti: "x", brandId: "aldia", exp: 9999999999, iat: 1 })).replace(/=+$/, "")}.${s}`;
    expect(await verifyApprovalLink(S, forged)).toEqual({ ok: false, reason: "bad-signature" });
    expect(await verifyApprovalLink("y".repeat(40), t)).toEqual({ ok: false, reason: "bad-signature" });
    expect(b).toBeTruthy();
  });
  it("expires after the ttl (14 days default) and can be revoked", async () => {
    const now = Date.UTC(2026, 11, 16);
    const t = await signApprovalLink(S, { brandId: "legality", now, jti: "j1" });
    expect((await verifyApprovalLink(S, t, { now: now + 13 * 86400e3 })).ok).toBe(true);
    expect(await verifyApprovalLink(S, t, { now: now + 15 * 86400e3 })).toEqual({ ok: false, reason: "expired" });
    expect(await verifyApprovalLink(S, t, { now, revoked: new Set(["j1"]) })).toEqual({ ok: false, reason: "revoked" });
  });
  it("refuses a short secret and malformed tokens", async () => {
    await expect(signApprovalLink("short", { brandId: "a" })).rejects.toThrow();
    expect(await verifyApprovalLink(S, "garbage")).toEqual({ ok: false, reason: "malformed" });
  });
});
