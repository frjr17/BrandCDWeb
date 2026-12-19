import "server-only";
import { applicationDefault, cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { firebaseConfig, firestoreDatabaseId, tenantId } from "./config";
import type { Role } from "@brandcd/domain";

/**
 * Server-side Firebase. Credentials: FIREBASE_SERVICE_ACCOUNT (JSON string) if set, otherwise Application Default
 * Credentials (`gcloud auth application-default login` locally, the runtime service account in Cloud Run).
 * With the emulators, set FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST and no credentials are needed.
 */
export function adminApp(): App {
  const existing = getApps().find((a) => a.name === "brandcd");
  if (existing) return existing;
  const sa = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  return initializeApp({ projectId: firebaseConfig.projectId, credential: sa ? cert(JSON.parse(sa)) : applicationDefault() }, "brandcd");
}
export const adminDb = () => getFirestore(adminApp(), firestoreDatabaseId);
/** Auth scoped to the Brand CD tenant when one is configured. */
export function adminAuth() {
  const a = getAuth(adminApp());
  return tenantId ? a.tenantManager().authForTenant(tenantId) : a;
}

export type MemberClaims = { bcd_role: Role; bcd_brands: string[] };
/** The only place that writes claims. Keep `*` for "all brands"; approvers get exactly one brand. */
export function claimsFor(role: Role, brandIds: string[] | "all"): MemberClaims {
  if (role === "approver" && (brandIds === "all" || brandIds.length !== 1)) throw new Error("An approver belongs to exactly one brand");
  return { bcd_role: role, bcd_brands: brandIds === "all" ? ["*"] : brandIds };
}
export async function setMemberClaims(uid: string, role: Role, brandIds: string[] | "all") {
  await adminAuth().setCustomUserClaims(uid, claimsFor(role, brandIds));
}
