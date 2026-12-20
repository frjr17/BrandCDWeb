import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildArgs } from "./build-args";
import type { EditList } from "@brandcd/domain";

/**
 * Contract with the desktop app: `apps/desktop/render-guard` validates the arguments this function produces.
 * The Rust test reads the same fixture. If you change buildArgs on purpose, regenerate it with
 *   UPDATE_FIXTURE=1 npx vitest run -w packages/edl   (from packages/edl: UPDATE_FIXTURE=1 npx vitest run)
 * and make sure `cargo test -p render-guard` still passes (extend the allow-list if the new filters are safe).
 */
const FIXTURE = new URL("../../../apps/desktop/render-guard/tests/build-args.fixture.json", import.meta.url);
const edl: EditList = { version: 1, fps: 30, width: 1080, height: 1920, aspect: "9:16", durationSec: 9, items: [
  { id: "v0", track: "video", label: "Cut 1", start: 0, end: 4, clipId: "c1", srcIn: 1, srcOut: 5 },
  { id: "v1", track: "video", label: "Cut 2", start: 4, end: 9, clipId: "c1", srcIn: 8, srcOut: 13 },
  { id: "b0", track: "broll", label: "B-roll", start: 3, end: 6, clipId: "b1", srcIn: 0, srcOut: 3 },
  { id: "c0", track: "captions", label: "Hola", start: 0, end: 2 },
  { id: "m0", track: "music", label: "Music", start: 0, end: 9, clipId: "m1" },
] };
const args = buildArgs({ edl, clips: { c1: "/CLIP/c1.mp4", b1: "/CLIP/b1.mp4", m1: "/CLIP/m1.mp4" }, out: "reel.mp4" }, "captions.srt");

describe("buildArgs contract with the desktop guard", () => {
  it("matches the committed fixture", () => {
    if (process.env.UPDATE_FIXTURE) writeFileSync(FIXTURE, JSON.stringify(args, null, 2) + "\n");
    expect(args).toEqual(JSON.parse(readFileSync(FIXTURE, "utf8")));
  });
  it("uses only the flags and placeholders the guard allows", () => {
    expect(args.filter((a) => a.startsWith("-") && a.length > 1 && !/^-\d/.test(a))).toEqual(["-y", "-hide_banner", "-i", "-i", "-i", "-filter_complex", "-map", "-map", "-t", "-c:v", "-preset", "-crf", "-pix_fmt", "-c:a", "-b:a", "-movflags"]);
  });
});
