import type { Auth } from "firebase-admin/auth";

/** The few Auth methods used here; satisfied by both the project Auth and a tenant-scoped one. */
export type AuthLike = Pick<Auth, "getUserByEmail" | "createUser" | "setCustomUserClaims" | "revokeRefreshTokens">;
import type { Firestore } from "firebase-admin/firestore";
import { can, type Role } from "@brandcd/domain";
import { claimsFor } from "./claims";

/** Member management (owner only). Pure over admin Auth + Firestore, so routes, scripts and tests share it. */
export class MembersError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}
type Caller = { uid: string; member: { role: Role; brandIds: string[] | "all" } };
export type MemberRecord = { uid: string; email: string; role: Role; brandIds: string[] | "all"; updatedAt?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Only an owner of all brands manages people (same rule as Firestore `owner()`). */
function requireOwner(c: Caller) {
  if (!can(c.member.role, "member.invite") || c.member.brandIds !== "all") throw new MembersError(403, "forbidden");
}

export async function grantMember(auth: AuthLike, db: Firestore, caller: Caller, input: { email?: string; role?: string; brandIds?: string[] | "all" }) {
  requireOwner(caller);
  const email = (input.email ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) throw new MembersError(400, "invalid-email");
  const role = input.role as Role;
  if (role !== "owner" && role !== "editor" && role !== "approver") throw new MembersError(400, "invalid-role");
  const brandIds = input.brandIds;
  if (brandIds !== "all" && (!Array.isArray(brandIds) || brandIds.length === 0)) throw new MembersError(400, "brands-required");
  if (role === "approver" && (brandIds === "all" || brandIds.length !== 1)) throw new MembersError(400, "approver-one-brand");
  if (role === "owner" && brandIds !== "all") throw new MembersError(400, "owner-all-brands");
  if (brandIds !== "all") for (const b of brandIds) if (!(await db.doc(`brands/${b}`).get()).exists) throw new MembersError(404, "brand-not-found");

  let user; let created = false;
  try { user = await auth.getUserByEmail(email); } catch { user = await auth.createUser({ email }); created = true; }
  if (user.uid === caller.uid && (role !== "owner")) throw new MembersError(409, "cannot-demote-self");
  await auth.setCustomUserClaims(user.uid, claimsFor(role, brandIds));
  await auth.revokeRefreshTokens(user.uid); // their next sign-in carries the new role
  const rec = { email, role, brandIds, updatedAt: new Date().toISOString(), invitedBy: caller.uid };
  await db.doc(`members/${user.uid}`).set(rec, { merge: true });
  return { uid: user.uid, created, email, role, brandIds };
}

export async function listMembers(db: Firestore, caller: Caller): Promise<MemberRecord[]> {
  requireOwner(caller);
  const q = await db.collection("members").get();
  return q.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<MemberRecord, "uid">) })).sort((a, b) => a.email.localeCompare(b.email));
}

export async function removeMember(auth: AuthLike, db: Firestore, caller: Caller, uid: string) {
  requireOwner(caller);
  if (uid === caller.uid) throw new MembersError(409, "cannot-remove-self");
  await auth.setCustomUserClaims(uid, null); // no Brand CD claims: the app shows "no access"
  await auth.revokeRefreshTokens(uid);
  await db.doc(`members/${uid}`).delete();
}
