import { run } from "./ffmpeg";

export type Span = { start: number; end: number };
/** ffmpeg silencedetect -> silent spans. */
export async function detectSilences(file: string, noiseDb = -35, minSec = 0.4): Promise<Span[]> {
  const { stderr } = await run("ffmpeg", ["-hide_banner", "-i", file, "-af", `silencedetect=noise=${noiseDb}dB:d=${minSec}`, "-f", "null", "-"]);
  const out: Span[] = []; let cur: number | null = null;
  for (const line of stderr.split("\n")) {
    const s = line.match(/silence_start: ([\d.]+)/); if (s) cur = parseFloat(s[1]!);
    const e = line.match(/silence_end: ([\d.]+)/); if (e && cur !== null) { out.push({ start: cur, end: parseFloat(e[1]!) }); cur = null; }
  }
  return out;
}
/** Complement of silences within [0, duration], dropping slivers, keeping a small pad around speech. */
export function keepSpans(silences: Span[], duration: number, pad = 0.08, minKeep = 0.25): Span[] {
  const keep: Span[] = []; let t = 0;
  for (const s of silences) { if (s.start - t > minKeep) keep.push({ start: Math.max(0, t - 0), end: Math.min(duration, s.start + pad) }); t = Math.max(0, s.end - pad); }
  if (duration - t > minKeep) keep.push({ start: t, end: duration });
  return keep;
}
