import { describe, expect, it } from "vitest";
import { STUDIO } from "@brandcd/domain";
import { clampTime, formatClock, itemPercent, itemsOf, seekFromClick, timelineToEdl } from "./edl";

describe("timelineToEdl", () => {
  const edl = timelineToEdl(STUDIO.timeline);
  it("builds a v1 EDL for 9:16 by default", () => {
    expect(edl).toMatchObject({ version: 1, fps: 30, width: 1080, height: 1920, aspect: "9:16", durationSec: 45 });
  });
  it("keeps every timeline item once, with unique ids", () => {
    const t = STUDIO.timeline;
    expect(edl.items).toHaveLength(t.video.length + t.broll.length + t.captions.length + t.music.length);
    expect(new Set(edl.items.map((i) => i.id)).size).toBe(edl.items.length);
  });
  it("maps tracks, labels and times", () => {
    expect(itemsOf(edl, "video").map((i) => [i.label, i.start, i.end])).toEqual(STUDIO.timeline.video);
    expect(itemsOf(edl, "broll")[1]).toMatchObject({ label: "Documentos", clipId: "c3", srcIn: 0, srcOut: 7 });
    expect(itemsOf(edl, "video")[0]).toMatchObject({ clipId: "c1", srcIn: 0, srcOut: 4 });
    expect(itemsOf(edl, "video").at(-1)?.clipId).toBeUndefined();
  });
  it("never has an item outside the duration or reversed", () => {
    for (const i of edl.items) { expect(i.start).toBeGreaterThanOrEqual(0); expect(i.end).toBeLessThanOrEqual(45); expect(i.end).toBeGreaterThan(i.start); }
  });
  it("changes dimensions with the aspect", () => {
    expect(timelineToEdl(STUDIO.timeline, "4:5")).toMatchObject({ width: 1080, height: 1350, aspect: "4:5" });
    expect(timelineToEdl(STUDIO.timeline, "1:1")).toMatchObject({ width: 1080, height: 1080 });
  });
});

describe("timeline helpers", () => {
  it("positions items as percentages", () => {
    expect(itemPercent({ start: 0, end: 4.5 }, 45)).toEqual({ left: 0, width: 10 });
    expect(itemPercent({ start: 22.5, end: 45 }, 45)).toEqual({ left: 50, width: 50 });
  });
  it("formats and clamps time", () => {
    expect(formatClock(12)).toBe("0:12");
    expect(formatClock(45)).toBe("0:45");
    expect(formatClock(75.9)).toBe("1:15");
    expect(clampTime(-3, 45)).toBe(0);
    expect(clampTime(99, 45)).toBe(45);
  });
  it("seeks from a click", () => {
    expect(seekFromClick(150, 100, 200, 45)).toBeCloseTo(11.25);
    expect(seekFromClick(50, 100, 200, 45)).toBe(0);
    expect(seekFromClick(500, 100, 200, 45)).toBe(45);
    expect(seekFromClick(10, 0, 0, 45)).toBe(0);
  });
});
