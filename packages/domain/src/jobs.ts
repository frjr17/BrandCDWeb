import type { EditList } from "./types";

/** Studio jobs (P4). The web app writes a `queued` job; the worker claims it, runs it and writes the result. */
export type JobStatus = "queued" | "running" | "done" | "failed";
export type AutoEditInput = {
  clipId: string; clipPath: string; aspect: "9:16" | "4:5" | "1:1"; maxSec: number; lang: "es" | "en" | "auto";
  brollClipId?: string; brollPath?: string; musicClipId?: string; musicPath?: string;
};
export type RenderJobInput = { edl: EditList; clips: Record<string, string>; outPath: string };
export type JobInput = { type: "autoedit"; autoedit: AutoEditInput } | { type: "render"; render: RenderJobInput };
export type JobResult = { edl?: EditList; removedSilences?: number; outPath?: string; durationSec?: number };
export type Job = JobInput & {
  id: string; brandId: string; status: JobStatus; step?: string; progress?: number; attempts: number;
  createdAt: string; createdBy?: string; result?: JobResult; error?: string;
};
export const MAX_JOB_ATTEMPTS = 3;
/** Storage paths a job may touch: always inside its own brand folder. */
export const jobPathOk = (brandId: string, p: string) => p.startsWith(`brands/${brandId}/`) && !p.includes("..");
export function jobPaths(j: Job): string[] {
  return j.type === "autoedit"
    ? [j.autoedit.clipPath, j.autoedit.brollPath, j.autoedit.musicPath].filter((x): x is string => !!x)
    : [...Object.values(j.render.clips), j.render.outPath];
}
