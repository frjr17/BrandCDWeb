import { describe, expect, it } from "vitest";
import type { EditList } from "@brandcd/domain";
import { assignClips, clipIdsOf, isDesktop, outputName, renderRequest } from "./desktop";

const edl: EditList = { version: 1, fps: 30, width: 1080, height: 1920, aspect: "9:16", durationSec: 6, items: [
  { id: "m0", track: "music", label: "m", start: 0, end: 6, clipId: "song" },
  { id: "v0", track: "video", label: "a", start: 0, end: 3, clipId: "main", srcIn: 0, srcOut: 3 },
  { id: "v1", track: "video", label: "b", start: 3, end: 6, clipId: "main", srcIn: 5, srcOut: 8 },
  { id: "b0", track: "broll", label: "b", start: 1, end: 2, clipId: "cutaway", srcIn: 0, srcOut: 1 },
  { id: "c0", track: "captions", label: "Hola", start: 0, end: 2 },
] };

describe("desktop bridge", () => {
  it("is off in a plain browser or Node", () => { expect(isDesktop()).toBe(false); });
  it("orders clip ids video, b-roll, music, without repeats", () => { expect(clipIdsOf(edl)).toEqual(["main", "cutaway", "song"]); });
  it("assigns picked files in order and reports what is missing", () => {
    expect(assignClips(edl, ["/a.mp4", "/b.mp4", "/c.m4a"])).toEqual({ clips: { main: "/a.mp4", cutaway: "/b.mp4", song: "/c.m4a" }, missing: [] });
    expect(assignClips(edl, ["/a.mp4"]).missing).toEqual(["cutaway", "song"]);
  });
  it("builds a request with the same ffmpeg arguments as the worker, plus the captions", () => {
    const r = renderRequest(edl, { main: "/a.mp4", cutaway: "/b.mp4", song: "/c.m4a" }, "reel.mp4");
    expect(r.args.at(-1)).toBe("reel.mp4"); expect(r.args.filter((a) => a === "-i")).toHaveLength(3); expect(r.srt).toContain("Hola");
    expect(renderRequest({ ...edl, items: edl.items.filter((i) => i.track !== "captions") }, { main: "/a.mp4", cutaway: "/b.mp4", song: "/c.m4a" }, "r.mp4").srt).toBeNull();
  });
  it("rejects an invalid EDL before anything is sent", () => { expect(() => renderRequest({ version: 1 }, {}, "x.mp4")).toThrow(); });
  it("names outputs safely", () => {
    expect(outputName("Visa de Pensionado: 3 mitos", new Date("2026-12-20T10:05:00Z"))).toBe("Visa-de-Pensionado-3-mitos-202612201005.mp4");
    expect(outputName("../../etc", new Date("2026-12-20T10:05:00Z"))).toMatch(/^[A-Za-z0-9-]+\.mp4$/);
  });
});
