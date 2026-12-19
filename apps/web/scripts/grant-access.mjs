// Invite a person to Brand CD: creates the user in the Brand CD tenant (if missing) and writes the role claims.
//   node --env-file=../../.env.local scripts/grant-access.mjs person@agency.com owner all
//   node --env-file=../../.env.local scripts/grant-access.mjs client@legality.com approver legality
// Credentials: gcloud application-default login (or FIREBASE_SERVICE_ACCOUNT). With emulators set
// FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 and FIRESTORE_EMULATOR_HOST=127.0.0.1:8080.
import { initializeApp, applicationDefault, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const [email, role, brands] = process.argv.slice(2);
if (!email || !["owner", "editor", "approver"].includes(role) || !brands) {
  console.error("usage: grant-access.mjs <email> <owner|editor|approver> <all|brandId[,brandId]>"); process.exit(1);
}
const brandIds = brands === "all" ? "all" : brands.split(",").map((b) => b.trim()).filter(Boolean);
if (role === "approver" && (brandIds === "all" || brandIds.length !== 1)) { console.error("An approver belongs to exactly one brand."); process.exit(1); }
const sa = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
const app = initializeApp({ projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, credential: sa ? cert(JSON.parse(sa)) : applicationDefault() });
const tenant = process.env.NEXT_PUBLIC_FIREBASE_TENANT_ID;
const auth = tenant && !process.env.FIREBASE_AUTH_EMULATOR_HOST ? getAuth(app).tenantManager().authForTenant(tenant) : getAuth(app);
let user; try { user = await auth.getUserByEmail(email); } catch { user = await auth.createUser({ email }); console.log("created user", user.uid); }
await auth.setCustomUserClaims(user.uid, { bcd_role: role, bcd_brands: brandIds === "all" ? ["*"] : brandIds });
await getFirestore(app, process.env.NEXT_PUBLIC_FIRESTORE_DATABASE_ID || "brand-cd").doc(`members/${user.uid}`).set({ email, role, brandIds, updatedAt: new Date().toISOString() }, { merge: true });
console.log(`ok: ${email} is ${role} of ${brandIds === "all" ? "all brands" : brandIds.join(", ")}. They must sign out and in again to refresh their token.`);
