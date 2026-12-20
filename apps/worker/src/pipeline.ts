import type { EditDecision, EditList } from "@brandcd/domain";
import { ASPECT_SIZE, parseEdl } from "@brandcd/edl";
import { probe } from "./ffmpeg";
import { detectSilences, keepSpans } from "./silence";
import type { TranscriptionProvider } from "./transcribe";

/**
 * Baseline AI edit (no LLM needed): transcribe, cut silences and "ums", caption by word groups.
 * The LLM stage (P4) only rewrites the EDL (reorders, picks B-roll, trims to length); this function
 * guarantees there is always a valid EDL to start from.
 */
export async function autoEdit(opts: {
  clipId: string; file: string; transcriber: TranscriptionProvider; aspect?: "9:16" | "4:5" | "1:1"; maxSec?: number; lang?: "es" | "en" | "auto";
  brollClipId?: string; brollDur?: number; musicClipId?: string;
}): Promise<{ edl: EditList; removedSilences: number }> {
  const aspect = opts.aspect ?? "9:16";
  const [width, height] = ASPECT_SIZE[aspect];
  const [info, sil, tr] = await Promise.all([probe(opts.file), detectSilences(opts.file), opts.transcriber.transcribe(opts.file, { lang: opts.lang })]);
  const keep = keepSpans(sil, info.duration);
  const items: EditDecision[] = []; let t = 0;
  const maxSec = opts.maxSec ?? 60;
  const map: { src0: number; src1: number; out0: number }[] = [];
  for (const [i, k] of keep.entries()) {
    const len = Math.min(k.end - k.start, maxSec - t); if (len <= 0.05) break;
    items.push({ id: `v${i}`, track: "video", label: `Cut ${i + 1}`, start: t, end: t + len, clipId: opts.clipId, srcIn: k.start, srcOut: k.start + len });
    map.push({ src0: k.start, src1: k.start + len, out0: t }); t += len;
  }
  // captions: groups of ~4 words, mapped from source time to output time (words in cut gaps are dropped)
  const words = tr.segments.flatMap((s) => s.words);
  const toOut = (s: number) => { const m = map.find((x) => s >= x.src0 && s < x.src1); return m ? m.out0 + (s - m.src0) : null; };
  for (let i = 0, n = 0; i < words.length; i += 4, n++) {
    const g = words.slice(i, i + 4); const a = toOut(g[0]!.start), b = toOut(g[g.length - 1]!.end - 0.001);
    if (a === null || b === null || b <= a) continue;
    items.push({ id: `c${n}`, track: "captions", label: g.map((w) => w.word.trim()).join(" "), start: a, end: Math.min(b + 0.05, t) });
  }
  if (opts.brollClipId && t > 6) {
    const d = Math.min(opts.brollDur ?? 3, 3, t / 3);
    items.push({ id: "b0", track: "broll", label: "B-roll", start: t / 3, end: t / 3 + d, clipId: opts.brollClipId, srcIn: 0, srcOut: d });
  }
  if (opts.musicClipId) items.push({ id: "m0", track: "music", label: "Music", start: 0, end: t, clipId: opts.musicClipId });
  const edl = parseEdl({ version: 1, fps: 30, width, height, aspect, durationSec: Math.round(t * 1000) / 1000, items });
  return { edl, removedSilences: sil.length };
}
