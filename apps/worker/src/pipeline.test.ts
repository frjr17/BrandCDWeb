import { describe, it, expect, beforeAll } from "vitest";
import { existsSync } from "node:fs";
import { mkdtemp as mk } from "node:fs/promises";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import { parseEdl, buildArgs, renderEdl, autoEdit, probe, run, keepSpans, detectSilences, FasterWhisperProvider, MockTranscription, toSrt } from "./index";

const hasTools = async () => { try { await run("ffmpeg", ["-version"]); await run("espeak-ng", ["--version"]); return true; } catch { return false; } };
const hasWhisper = existsSync(`${homedir()}/.local/share/whisper/venv/bin/python`);
let dir = ""; let speech = ""; let broll = ""; let ok = false;

beforeAll(async () => {
  ok = await hasTools(); if (!ok) return;
  dir = await mk(join(tmpdir(), "bcd-test-"));
  // 3 spoken phrases separated by 1.2 s of silence, over a test pattern: video with audio.
  const phrases = ["¿Cree que necesita tener sesenta y cinco años?", "Es uno de los mitos más comunes.", "Hoy le explico tres."];
  const wavs: string[] = [];
  for (const [i, p] of phrases.entries()) { const w = join(dir, `p${i}.wav`); await run("espeak-ng", ["-v", "es", "-s", "150", "-w", w, p]); wavs.push(w); }
  const args = ["-y", ...wavs.flatMap((w, i) => ["-i", w, ...(i < wavs.length - 1 ? ["-f", "lavfi", "-t", "1.2", "-i", "anullsrc=r=22050:cl=mono"] : [])])];
  const n = wavs.length + (wavs.length - 1);
  const labels = Array.from({ length: n }, (_, i) => `[${i}:a]aresample=22050,aformat=channel_layouts=mono`).map((x, i) => `${x}[s${i}]`).join(";");
  const audio = join(dir, "speech.wav");
  await run("ffmpeg", [...args, "-filter_complex", `${labels};${Array.from({ length: n }, (_, i) => `[s${i}]`).join("")}concat=n=${n}:v=0:a=1[a]`, "-map", "[a]", audio]);
  speech = join(dir, "speech.mp4");
  await run("ffmpeg", ["-y", "-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=30", "-i", audio, "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", speech]);
  broll = join(dir, "broll.mp4");
  await run("ffmpeg", ["-y", "-f", "lavfi", "-i", "smptebars=size=1280x720:rate=30", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", "5", "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", broll]);
}, 60_000);

describe("EDL", () => {
  it("rejects gaps in the video track and missing sources", () => {
    const base = { version: 1, fps: 30, width: 1080, height: 1920, aspect: "9:16", durationSec: 10 };
    expect(() => parseEdl({ ...base, items: [{ id: "a", track: "video", label: "", start: 0, end: 3, clipId: "c", srcIn: 0, srcOut: 3 }, { id: "b", track: "video", label: "", start: 5, end: 8, clipId: "c", srcIn: 3, srcOut: 6 }] })).toThrow(/gap/);
    expect(() => parseEdl({ ...base, items: [{ id: "a", track: "video", label: "", start: 0, end: 3 }] })).toThrow(/needs clipId/);
  });
  it("silence math keeps speech", () => {
    expect(keepSpans([{ start: 2, end: 3 }], 5).length).toBe(2);
  });
  it("builds ffmpeg args and srt", () => {
    const edl = parseEdl({ version: 1, fps: 30, width: 1080, height: 1920, aspect: "9:16", durationSec: 3, items: [
      { id: "v", track: "video", label: "x", start: 0, end: 3, clipId: "c", srcIn: 0, srcOut: 3 }, { id: "k", track: "captions", label: "Hola", start: 0, end: 1 }] });
    expect(buildArgs({ edl, clips: { c: "/x.mp4" }, out: "o.mp4" }, "captions.srt").join(" ")).toContain("subtitles=captions.srt");
    expect(toSrt(edl)).toContain("00:00:00,000 --> 00:00:01,000");
  });
});

describe.runIf(true)("real pipeline (ffmpeg + espeak-ng + faster-whisper)", () => {
  it("detects the silences we inserted", async () => {
    if (!ok) return;
    const s = await detectSilences(speech);
    expect(s.length).toBeGreaterThanOrEqual(2);
  }, 30_000);

  it.runIf(hasWhisper)("transcribes Spanish, cuts silences, captions and renders a 9:16 mp4", async () => {
    if (!ok) return;
    const { edl, removedSilences } = await autoEdit({ clipId: "main", file: speech, transcriber: new FasterWhisperProvider(), aspect: "9:16", lang: "es", brollClipId: "br", brollDur: 2 });
    expect(removedSilences).toBeGreaterThanOrEqual(2);
    const src = await probe(speech);
    expect(edl.durationSec).toBeLessThan(src.duration - 1); // silences removed
    const caps = edl.items.filter((i) => i.track === "captions").map((i) => i.label).join(" ").toLowerCase();
    expect(caps).toMatch(/mitos|a[ñn]os|explico/);
    const out = join(dir, "out.mp4");
    await renderEdl({ edl, clips: { main: speech, br: broll }, out });
    const o = await probe(out);
    expect([o.width, o.height]).toEqual([1080, 1920]);
    expect(Math.abs(o.duration - edl.durationSec)).toBeLessThan(0.5);
    expect(o.hasAudio).toBe(true);
  }, 240_000);

  it("renders without a transcript service (mock) too", async () => {
    if (!ok) return;
    const { edl } = await autoEdit({ clipId: "main", file: speech, transcriber: new MockTranscription({ language: "es", segments: [] }), aspect: "1:1" });
    const out = join(dir, "sq.mp4"); await renderEdl({ edl, clips: { main: speech }, out });
    const o = await probe(out); expect([o.width, o.height]).toEqual([1080, 1080]);
  }, 120_000);
});

// ---- job runner (P4): queue + files are in memory, media tools are real ----
import { copyFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import type { Job, JobResult } from "@brandcd/domain";
import { drain, runJob, type Files, type JobQueue } from "./jobs";

describe("job runner", () => {
  const store = new Map<string, string>();               // storage path -> local file
  const files: Files = {
    async download(p, d) { const src = store.get(p); if (!src) throw new Error(`no such object ${p}`); const out = join(d, p.replace(/\//g, "_")); await copyFile(src, out); return out; },
    async upload(local, p) { const dst = join(dir, `up-${p.replace(/\//g, "_")}`); await mkdir(dirname(dst), { recursive: true }); await copyFile(local, dst); store.set(p, dst); },
  };
  const transcript = { language: "es", segments: [{ start: 0, end: 4, text: "x", words: [{ start: 0.2, end: 0.6, word: "Cree" }, { start: 0.7, end: 1.0, word: "que" }, { start: 1.1, end: 1.5, word: "necesita" }, { start: 1.6, end: 2.0, word: "sesenta" }] }] };
  const mkJob = (o: Partial<Job> & Pick<Job, "type"> & Record<string, unknown>): Job => ({ id: "j1", brandId: "legality", status: "running", attempts: 1, createdAt: "2026-12-20T00:00:00Z", ...o }) as Job;
  const queueOf = (jobs: Job[]) => {
    const log: string[] = []; const results: Record<string, JobResult> = {}; const failed: Record<string, { error: string; retry: boolean }> = {};
    const q: JobQueue = {
      async claim() { return jobs.shift() ?? null; }, async update() {},
      async complete(j, r) { results[j.id] = r; log.push(`done ${j.id}`); },
      async fail(j, error, retry) { failed[j.id] = { error, retry }; log.push(`fail ${j.id}`); },
    };
    return { q, log, results, failed };
  };

  it("autoedit: downloads the clip, returns a valid EDL with cuts and captions", async () => {
    if (!ok) return;
    store.set("brands/legality/footage/a.mp4", speech);
    const job = mkJob({ type: "autoedit", autoedit: { clipId: "c1", clipPath: "brands/legality/footage/a.mp4", aspect: "9:16", maxSec: 45, lang: "es" } });
    const r = await runJob(job, { files, transcriber: new MockTranscription(transcript) });
    expect(r.edl!.items.some((i) => i.track === "video")).toBe(true);
    expect(r.edl!.items.some((i) => i.track === "captions")).toBe(true);
    expect(r.removedSilences).toBeGreaterThan(0);
  }, 60_000);

  it("render: produces an mp4 in storage with the EDL's duration", async () => {
    if (!ok) return;
    store.set("brands/legality/footage/a.mp4", speech);
    const auto = await runJob(mkJob({ type: "autoedit", autoedit: { clipId: "c1", clipPath: "brands/legality/footage/a.mp4", aspect: "9:16", maxSec: 45, lang: "es" } }), { files, transcriber: new MockTranscription(transcript) });
    const rj = mkJob({ type: "render", render: { edl: auto.edl!, clips: { c1: "brands/legality/footage/a.mp4" }, outPath: "brands/legality/renders/r1.mp4" } });
    const r = await runJob(rj, { files, transcriber: new MockTranscription(transcript) });
    const info = await probe(store.get("brands/legality/renders/r1.mp4")!);
    expect(Math.abs(info.duration - auto.edl!.durationSec)).toBeLessThan(0.5); expect(r.outPath).toBe("brands/legality/renders/r1.mp4");
  }, 120_000);

  it("refuses paths outside the job's brand folder (permanent failure, no retry)", async () => {
    const bad = mkJob({ type: "autoedit", autoedit: { clipId: "c1", clipPath: "brands/aldia/footage/secret.mp4", aspect: "9:16", maxSec: 45, lang: "es" } });
    const { q, failed } = queueOf([bad]);
    expect(await drain(q, { files, transcriber: new MockTranscription(transcript) })).toBe(1);
    expect(failed.j1).toMatchObject({ retry: false }); expect(failed.j1!.error).toMatch(/outside the brand folder/);
  });
  it("a transient failure is retried while attempts remain, then given up", async () => {
    const missing = (attempts: number) => mkJob({ type: "autoedit", attempts, autoedit: { clipId: "c1", clipPath: "brands/legality/footage/missing.mp4", aspect: "9:16", maxSec: 45, lang: "es" } });
    const a = queueOf([missing(1)]); await drain(a.q, { files, transcriber: new MockTranscription(transcript) });
    expect(a.failed.j1).toMatchObject({ retry: true });
    const b = queueOf([missing(3)]); await drain(b.q, { files, transcriber: new MockTranscription(transcript) });
    expect(b.failed.j1).toMatchObject({ retry: false });
  });
});
