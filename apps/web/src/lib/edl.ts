import type { EditDecision, EditList, STUDIO } from "@brandcd/domain";

type Timeline = typeof STUDIO.timeline;
export type Aspect = EditList["aspect"];
export type TrackName = EditDecision["track"];

export const FPS = 30;
export const DIMENSIONS: Record<Aspect, { width: number; height: number }> = {
  "9:16": { width: 1080, height: 1920 },
  "4:5": { width: 1080, height: 1350 },
  "1:1": { width: 1080, height: 1080 },
};
export const ASPECT_RATIO: Record<Aspect, string> = { "9:16": "9 / 16", "4:5": "4 / 5", "1:1": "1 / 1" };
const TALK_CLIP = "c1";
const BROLL_CLIPS: Record<string, string> = { Oficina: "c2", Documentos: "c3" };

const round = (n: number) => Math.round(n * 1000) / 1000;

/** Converts the studio timeline seed into the shared EDL consumed by the worker and the desktop renderer. */
export function timelineToEdl(tl: Timeline, aspect: Aspect = "9:16"): EditList {
  const items: EditDecision[] = [];
  tl.video.forEach(([label, start, end], i) => {
    const talk = label !== "Outro";
    items.push({ id: `video-${i + 1}`, track: "video", label, start, end, ...(talk ? { clipId: TALK_CLIP, srcIn: start, srcOut: end } : {}) });
  });
  tl.broll.forEach(([label, start, end], i) => {
    const clipId = BROLL_CLIPS[label];
    items.push({ id: `broll-${i + 1}`, track: "broll", label, start, end, ...(clipId ? { clipId, srcIn: 0, srcOut: round(end - start) } : {}) });
  });
  tl.captions.forEach(([start, end], i) => items.push({ id: `captions-${i + 1}`, track: "captions", label: "Captions", start, end }));
  tl.music.forEach(([start, end], i) => items.push({ id: `music-${i + 1}`, track: "music", label: "Music", start, end }));
  return { version: 1, fps: FPS, ...DIMENSIONS[aspect], aspect, durationSec: tl.duration, items };
}

/** Position of an item on a track, as percentages of the total duration. */
export function itemPercent(item: Pick<EditDecision, "start" | "end">, durationSec: number) {
  return { left: round((item.start / durationSec) * 100), width: round(((item.end - item.start) / durationSec) * 100) };
}

export const itemsOf = (edl: EditList, track: TrackName) => edl.items.filter((i) => i.track === track);

export const clampTime = (t: number, durationSec: number) => Math.min(durationSec, Math.max(0, t));

/** m:ss, used by the time readout and the ruler. */
export function formatClock(sec: number) {
  const s = Math.floor(Math.max(0, sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Seconds for a click at `x` inside a track area starting at `left` with the given `width` (px). */
export function seekFromClick(x: number, left: number, width: number, durationSec: number) {
  if (width <= 0) return 0;
  return clampTime(((x - left) / width) * durationSec, durationSec);
}
