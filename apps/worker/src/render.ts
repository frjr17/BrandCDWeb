import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildArgs, parseEdl, toSrt, type RenderInput } from "@brandcd/edl";
import { run } from "./ffmpeg";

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
