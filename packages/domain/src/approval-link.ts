/**
 * Approver magic links (D4): HMAC-signed, scoped to ONE brand (and optionally specific posts), expiring, revocable.
 * Uses Web Crypto so it runs on Node, Cloud Functions and edge. The secret is APPROVAL_LINK_SECRET (server only).
 */
export type LinkClaims = { jti: string; brandId: string; postIds?: string[]; exp: number; iat: number };

const enc = new TextEncoder();
const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const key = (secret: string, usage: KeyUsage[]) => crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, usage);

export async function signApprovalLink(secret: string, c: { brandId: string; postIds?: string[]; ttlDays?: number; now?: number; jti?: string }): Promise<string> {
  if (secret.length < 32) throw new Error("APPROVAL_LINK_SECRET must be at least 32 characters");
  const now = Math.floor((c.now ?? Date.now()) / 1000);
  const claims: LinkClaims = { jti: c.jti ?? crypto.randomUUID(), brandId: c.brandId, postIds: c.postIds, iat: now, exp: now + Math.round((c.ttlDays ?? 14) * 86400) };
  const body = b64u(enc.encode(JSON.stringify(claims)));
  const sig = await crypto.subtle.sign("HMAC", await key(secret, ["sign"]), enc.encode(body));
  return `${body}.${b64u(sig)}`;
}
export type VerifyResult = { ok: true; claims: LinkClaims } | { ok: false; reason: "malformed" | "bad-signature" | "expired" | "revoked" };
export async function verifyApprovalLink(secret: string, token: string, opts: { now?: number; revoked?: Set<string> } = {}): Promise<VerifyResult> {
  const [body, sig] = token.split(".");
  if (!body || !sig) return { ok: false, reason: "malformed" };
  let valid = false;
  try { valid = await crypto.subtle.verify("HMAC", await key(secret, ["verify"]), fromB64u(sig), enc.encode(body)); } catch { return { ok: false, reason: "malformed" }; }
  if (!valid) return { ok: false, reason: "bad-signature" };
  let claims: LinkClaims;
  try { claims = JSON.parse(new TextDecoder().decode(fromB64u(body))); } catch { return { ok: false, reason: "malformed" }; }
  if (claims.exp * 1000 < (opts.now ?? Date.now())) return { ok: false, reason: "expired" };
  if (opts.revoked?.has(claims.jti)) return { ok: false, reason: "revoked" };
  return { ok: true, claims };
}
/** An approver token may only touch posts of its brand (and listed posts, if scoped). */
export const linkAllows = (c: LinkClaims, brandId: string, postId: string) => c.brandId === brandId && (!c.postIds || c.postIds.includes(postId));
