"use client";
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { connectStorageEmulator, getStorage, type FirebaseStorage } from "firebase/storage";
import { emulatorHosts, firebaseConfig, firestoreDatabaseId, tenantId, useEmulators } from "./config";

const g = globalThis as unknown as { __bcd?: { app: FirebaseApp; auth: Auth; db: Firestore; storage: FirebaseStorage } };

/** Browser-side Firebase, created once. Connects to the local emulators when NEXT_PUBLIC_USE_EMULATORS=1. */
export function firebase() {
  if (g.__bcd) return g.__bcd;
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  const auth = getAuth(app);
  if (tenantId && !useEmulators) auth.tenantId = tenantId;
  const db = getFirestore(app, firestoreDatabaseId);
  const storage = getStorage(app, firebaseConfig.storageBucket ? `gs://${firebaseConfig.storageBucket}` : undefined);
  if (useEmulators) {
    connectAuthEmulator(auth, emulatorHosts.auth, { disableWarnings: true });
    connectFirestoreEmulator(db, ...emulatorHosts.firestore);
    connectStorageEmulator(storage, ...emulatorHosts.storage);
  }
  return (g.__bcd = { app, auth, db, storage });
}
