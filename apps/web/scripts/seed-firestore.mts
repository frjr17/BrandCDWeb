// Writes the Brand CD sample brands (Legality Panamá, AlDía, Pocket Ledger) into the `brand-cd` database.
//   Emulator (default):  FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npx tsx scripts/seed-firestore.mts
//   Real project:        npx tsx --env-file=../../.env.local scripts/seed-firestore.mts --real   (writes to nonprod-782ef!)
import { initializeApp, applicationDefault, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { BRANDS, IDEAS, POSTS, THREADS } from "@brandcd/domain";

const real = process.argv.includes("--real");
if (!real && !process.env.FIRESTORE_EMULATOR_HOST) { console.error("Refusing to write to a real project without --real. Set FIRESTORE_EMULATOR_HOST for the emulator."); process.exit(1); }
const sa = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "brand-cd-dev";
const app = real ? initializeApp({ projectId, credential: sa ? cert(JSON.parse(sa)) : applicationDefault() }) : initializeApp({ projectId });
const db = getFirestore(app, real ? process.env.NEXT_PUBLIC_FIRESTORE_DATABASE_ID || "brand-cd" : "(default)");
const j = <T,>(x: T) => JSON.parse(JSON.stringify(x)) as T;
const batch = db.batch();
for (const b of BRANDS) batch.set(db.doc(`brands/${b.id}`), j(b));
for (const i of IDEAS) batch.set(db.doc(`brands/${i.brandId}/ideas/${i.id}`), j(i));
for (const p of POSTS) batch.set(db.doc(`brands/${p.brandId}/posts/${p.id}`), j(p));
for (const t of THREADS) batch.set(db.doc(`brands/${t.brandId}/threads/${t.id}`), j(t));
await batch.commit();
console.log(`seeded ${BRANDS.length} brands, ${IDEAS.length} ideas, ${POSTS.length} posts, ${THREADS.length} threads (${real ? "REAL project" : "emulator"})`);
