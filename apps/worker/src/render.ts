import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { EditList } from "@brandcd/domain";
import { parseEdl, toSrt } from "./edl";
import { run } from "./ffmpeg";

export type RenderInput = { edl: EditList; clips: Record<string, string>; out: string; musicDb?: number; preset?: string; captionStyle?: string };

/** Pure: EDL -> ffmpeg arguments. The same function runs on Cloud Run and in the desktop app (P8). */
export function buildArgs(input: RenderInput, srtName: string | null): string[] {
  const edl = parseEdl(input.edl);
  const { width: W, height: H, fps } = edl;
  const args: string[] = ["-y", "-hide_banner"];
  const idx = new Map<string, number>();
  const need = (id: string) => {
    if (!idx.has(id)) { const p = input.clips[id]; if (!p) throw new Error(`Missing clip file for ${id}`); idx.set(id, idx.size); args.push("-i", p); }
    return idx.get(id)!;
  };
  const video = edl.items.filter((i) => i.track === "video").sort((a, b) => a.start - b.start);
  const broll = edl.items.filter((i) => i.track === "broll").sort((a, b) => a.start - b.start);
  const music = edl.items.find((i) => i.track === "music");
  if (video.length === 0) throw new Error("EDL has no video items");
  const f: string[] = [];
  const norm = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=${fps},format=yuv420p`;
  video.forEach((it, n) => {
    const i = need(it.clipId!);
    f.push(`[${i}:v]trim=start=${it.srcIn}:end=${it.srcOut},setpts=PTS-STARTPTS,${norm}[v${n}]`);
    f.push(`[${i}:a]atrim=start=${it.srcIn}:end=${it.srcOut},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo[a${n}]`);
  });
  f.push(`${video.map((_, n) => `[v${n}][a${n}]`).join("")}concat=n=${video.length}:v=1:a=1[vb][ab]`);
  let vlast = "vb";
  broll.forEach((it, n) => {
    const i = need(it.clipId!);
    f.push(`[${i}:v]trim=start=${it.srcIn}:end=${it.srcOut},setpts=PTS-STARTPTS+${it.start}/TB,${norm}[b${n}]`);
    f.push(`[${vlast}][b${n}]overlay=enable='between(t,${it.start},${it.end})':eof_action=pass[o${n}]`);
    vlast = `o${n}`;
  });
  if (srtName) { f.push(`[${vlast}]subtitles=${srtName}:force_style='${input.captionStyle ?? "Fontsize=18,Bold=1,Alignment=2,MarginV=120,Outline=2"}'[vout]`); vlast = "vout"; }
  let alast = "ab";
  if (music?.clipId) {
    const i = need(music.clipId);
    f.push(`[${i}:a]atrim=0:${edl.durationSec},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,volume=${input.musicDb ?? -18}dB[m]`);
    f.push(`[ab][m]amix=inputs=2:duration=first:normalize=0[amix]`); alast = "amix";
  }
  args.push("-filter_complex", f.join(";"), "-map", `[${vlast}]`, "-map", `[${alast}]`, "-t", String(edl.durationSec),
    "-c:v", "libx264", "-preset", input.preset ?? "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", input.out);
  return args;
}

export async function renderEdl(input: RenderInput): Promise<void> {
  const edl = parseEdl(input.edl);
  const dir = await mkdtemp(join(tmpdir(), "bcd-render-"));
  try {
    const hasCaps = edl.items.some((i) => i.track === "captions");
    if (hasCaps) await writeFile(join(dir, "captions.srt"), toSrt(edl));
    const abs: Record<string, string> = {}; for (const [k, v] of Object.entries(input.clips)) abs[k] = v;
    await run("ffmpeg", buildArgs({ ...input, clips: abs }, hasCaps ? "captions.srt" : null), { cwd: dir });
  } finally { await rm(dir, { recursive: true, force: true }); }
}
