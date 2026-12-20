import { z } from "zod";
import type { EditList } from "@brandcd/domain";

/** Runtime validation for the EDL (shared by web preview, cloud worker and the desktop renderer). */
export const EditDecisionSchema = z.object({
  id: z.string(), track: z.enum(["video", "broll", "captions", "music"]), label: z.string(),
  start: z.number().min(0), end: z.number().positive(), clipId: z.string().optional(),
  srcIn: z.number().min(0).optional(), srcOut: z.number().positive().optional(),
});
export const EditListSchema = z.object({
  version: z.literal(1), fps: z.number().int().min(10).max(60), width: z.number().int().min(16), height: z.number().int().min(16),
  aspect: z.enum(["9:16", "4:5", "1:1"]), durationSec: z.number().positive(), items: z.array(EditDecisionSchema),
}).superRefine((e, ctx) => {
  for (const [i, it] of e.items.entries()) {
    if (it.end <= it.start) ctx.addIssue({ code: "custom", message: `item ${it.id}: end must be after start`, path: ["items", i] });
    if ((it.track === "video" || it.track === "broll") && !(it.clipId && it.srcOut !== undefined && it.srcIn !== undefined))
      ctx.addIssue({ code: "custom", message: `item ${it.id}: ${it.track} needs clipId, srcIn, srcOut`, path: ["items", i] });
    if (it.end > e.durationSec + 0.001) ctx.addIssue({ code: "custom", message: `item ${it.id} ends after durationSec`, path: ["items", i] });
  }
  const v = e.items.filter((i) => i.track === "video").sort((a, b) => a.start - b.start);
  v.forEach((it, i) => { if (i > 0 && Math.abs(it.start - v[i - 1]!.end) > 0.02) ctx.addIssue({ code: "custom", message: `video track has a gap or overlap before ${it.id}`, path: ["items"] }); });
});
export const parseEdl = (x: unknown): EditList => EditListSchema.parse(x) as EditList;
export const ASPECT_SIZE = { "9:16": [1080, 1920], "4:5": [1080, 1350], "1:1": [1080, 1080] } as const;
export const toSrt = (e: EditList) => {
  const ts = (s: number) => { const ms = Math.round(s * 1000); const p = (n: number, l = 2) => String(n).padStart(l, "0"); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
  return e.items.filter((i) => i.track === "captions").sort((a, b) => a.start - b.start).map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.label}\n`).join("\n");
};
