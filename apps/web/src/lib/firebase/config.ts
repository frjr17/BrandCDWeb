/** Single place that reads Firebase settings. NEXT_PUBLIC_* values are safe for the browser (they are not secrets). */
export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "brand-cd-dev",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
};
/** The project is shared with other apps, so Brand CD uses a named database and its own bucket. */
export const firestoreDatabaseId = process.env.NEXT_PUBLIC_FIRESTORE_DATABASE_ID ?? "brand-cd";
/** Identity Platform tenant that isolates Brand CD users. Empty = plain project users (emulator default). */
export const tenantId = process.env.NEXT_PUBLIC_FIREBASE_TENANT_ID || undefined;
export const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === "1";
export const authRequired = process.env.NEXT_PUBLIC_AUTH_REQUIRED === "1";
export const emulatorHosts = { firestore: ["127.0.0.1", 8080] as const, auth: "http://127.0.0.1:9099", storage: ["127.0.0.1", 9199] as const };
