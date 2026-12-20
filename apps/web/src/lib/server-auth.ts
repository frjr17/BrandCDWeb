import "server-only";
import { adminAuth } from "./firebase/admin";
import { parseClaims } from "./claims";
import type { Role } from "@brandcd/domain";

export type Authed = { uid: string; email?: string; member: { role: Role; brandIds: string[] | "all" } };
export class HttpError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}

/** Verifies the Brand CD ID token (tenant-scoped, revocation checked) and returns the caller's role and brands. */
export async function requireMember(req: Request): Promise<Authed> {
  const bearer = req.headers.get("authorization")?.replace(/^Bearer /i, "");
  if (!bearer) throw new HttpError(401, "unauthenticated");
  let decoded;
  try { decoded = await adminAuth().verifyIdToken(bearer, true); } catch { throw new HttpError(401, "unauthenticated"); }
  const member = parseClaims(decoded as unknown as Record<string, unknown>);
  if (!member) throw new HttpError(403, "forbidden");
  return { uid: decoded.uid, email: decoded.email, member };
}
