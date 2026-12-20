import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { MAX_JOB_ATTEMPTS, jobPathOk, jobPaths, type Job, type JobResult } from "@brandcd/domain";
import { autoEdit } from "./pipeline";
import { probe } from "./ffmpeg";
import { renderEdl } from "./render";
import type { TranscriptionProvider } from "./transcribe";

/** Where media lives. Cloud: Firebase Storage. Tests and the desktop app: local folders. */
export interface Files {
  download(storagePath: string, dir: string): Promise<string>;
  upload(localFile: string, storagePath: string): Promise<void>;
}
/** The job queue. Cloud: Firestore. */
export interface JobQueue {
  /** Atomically takes one queued job (or a stale running one) and marks it running. Null when idle. */
  claim(): Promise<Job | null>;
  update(job: Job, patch: Partial<Pick<Job, "step" | "progress">>): Promise<void>;
  complete(job: Job, result: JobResult): Promise<void>;
  /** Puts the job back in the queue if it has attempts left, otherwise marks it failed. */
  fail(job: Job, error: string, retry: boolean): Promise<void>;
}
export type Deps = { files: Files; transcriber: TranscriptionProvider; tmp?: string };

/** Runs one job. Throws on failure; the caller decides about retries. Paths are checked against the job's own brand. */
export async function runJob(job: Job, deps: Deps, onStep: (step: string, progress: number) => Promise<void> = async () => {}): Promise<JobResult> {
  for (const p of jobPaths(job)) if (!jobPathOk(job.brandId, p)) throw new PermanentJobError(`path outside the brand folder: ${p}`);
  const dir = await mkdtemp(join(deps.tmp ?? tmpdir(), "bcd-job-"));
  try {
    if (job.type === "autoedit") {
      const a = job.autoedit;
      await onStep("download", 0.1);
      const file = await deps.files.download(a.clipPath, dir);
      await onStep("transcribe-and-cut", 0.3);
      const { edl, removedSilences } = await autoEdit({ clipId: a.clipId, file, transcriber: deps.transcriber, aspect: a.aspect, maxSec: a.maxSec, lang: a.lang, brollClipId: a.brollPath ? a.brollClipId : undefined, musicClipId: a.musicPath ? a.musicClipId : undefined });
      return { edl, removedSilences, durationSec: edl.durationSec };
    }
    const r = job.render;
    await onStep("download", 0.1);
    const clips: Record<string, string> = {};
    for (const [id, p] of Object.entries(r.clips)) clips[id] = await deps.files.download(p, dir);
    await onStep("render", 0.4);
    const out = join(dir, basename(r.outPath));
    await renderEdl({ edl: r.edl, clips, out });
    await onStep("upload", 0.9);
    await deps.files.upload(out, r.outPath);
    const info = await probe(out);
    return { outPath: r.outPath, durationSec: Math.round(info.duration * 1000) / 1000 };
  } finally { await rm(dir, { recursive: true, force: true }); }
}
/** Bad input will not get better on retry. */
export class PermanentJobError extends Error {}

/** Processes jobs until the queue is empty. Returns how many ran. */
export async function drain(queue: JobQueue, deps: Deps, log: (m: string) => void = () => {}): Promise<number> {
  let n = 0;
  for (let job = await queue.claim(); job; job = await queue.claim()) {
    n++;
    try {
      const result = await runJob(job, deps, (step, progress) => queue.update(job!, { step, progress }));
      await queue.complete(job, result);
      log(`job ${job.id} done`);
    } catch (e) {
      const msg = (e as Error).message.slice(0, 500);
      log(`job ${job.id} failed: ${msg}`);
      await queue.fail(job, msg, !(e instanceof PermanentJobError) && job.attempts < MAX_JOB_ATTEMPTS);
    }
  }
  return n;
}
