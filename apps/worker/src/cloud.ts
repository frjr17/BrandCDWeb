import { basename } from "node:path";
import { join } from "node:path";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { Firestore, getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import type { Job, JobResult } from "@brandcd/domain";
import type { Files, JobQueue } from "./jobs";

export const STALE_RUNNING_MS = 15 * 60_000;
const clean = <T,>(o: T): T => JSON.parse(JSON.stringify(o));

/** Firestore-backed queue: `brands/{id}/jobs/{jobId}`. Several workers can run at once: claiming is transactional. */
export class FirestoreQueue implements JobQueue {
  constructor(private db: Firestore, private now: () => Date = () => new Date()) {}
  async claim(): Promise<Job | null> {
    const brands = await this.db.collection("brands").select().get();
    const cutoff = new Date(this.now().getTime() - STALE_RUNNING_MS).toISOString();
    for (const b of brands.docs) {
      const col = this.db.collection(`brands/${b.id}/jobs`);
      const queued = await col.where("status", "==", "queued").limit(3).get();
      const stale = queued.empty ? await col.where("status", "==", "running").where("startedAt", "<", cutoff).limit(3).get() : queued;
      for (const d of stale.docs) {
        const job = await this.db.runTransaction(async (tx) => {
          const cur = await tx.get(d.ref); const c = cur.data();
          if (!c || (c.status !== "queued" && !(c.status === "running" && c.startedAt < cutoff))) return null;
          const attempts = ((c.attempts as number) ?? 0) + 1;
          tx.update(d.ref, { status: "running", attempts, startedAt: this.now().toISOString(), step: "starting", progress: 0, error: null });
          return { ...c, id: d.id, brandId: b.id, status: "running", attempts } as Job;
        });
        if (job) return job;
      }
    }
    return null;
  }
  private ref(j: Job) { return this.db.doc(`brands/${j.brandId}/jobs/${j.id}`); }
  async update(j: Job, patch: { step?: string; progress?: number }) { await this.ref(j).update(clean(patch)); }
  async complete(j: Job, result: JobResult) { await this.ref(j).update({ status: "done", step: "done", progress: 1, result: clean(result), finishedAt: this.now().toISOString() }); }
  async fail(j: Job, error: string, retry: boolean) { await this.ref(j).update({ status: retry ? "queued" : "failed", error, step: retry ? "retrying" : "failed", finishedAt: this.now().toISOString() }); }
}

/** Firebase Storage files. */
export class StorageFiles implements Files {
  constructor(private bucketName: string) {}
  private bucket() { return getStorage().bucket(this.bucketName); }
  async download(storagePath: string, dir: string) {
    const out = join(dir, storagePath.replace(/\//g, "_"));
    await this.bucket().file(storagePath).download({ destination: out });
    return out;
  }
  async upload(localFile: string, storagePath: string) {
    await this.bucket().upload(localFile, { destination: storagePath, metadata: { contentType: basename(localFile).endsWith(".mp4") ? "video/mp4" : undefined } });
  }
}

/** Initializes firebase-admin from the environment. Credentials: FIREBASE_SERVICE_ACCOUNT, else Application Default. */
export function cloudFromEnv(env: Record<string, string | undefined> = process.env) {
  const projectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, bucket = env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  if (!projectId || !bucket) throw new Error("Set NEXT_PUBLIC_FIREBASE_PROJECT_ID and NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET");
  const sa = env.FIREBASE_SERVICE_ACCOUNT?.trim();
  const app = getApps()[0] ?? initializeApp({ projectId, storageBucket: bucket, credential: sa ? cert(JSON.parse(sa)) : applicationDefault() });
  return { queue: new FirestoreQueue(getFirestore(app, env.NEXT_PUBLIC_FIRESTORE_DATABASE_ID || "brand-cd")), files: new StorageFiles(bucket) };
}
