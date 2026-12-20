import { buildArgs, parseEdl, toSrt } from "@brandcd/edl";
import type { EditList } from "@brandcd/domain";

/** Inside the Linux desktop app (Tauri) the page can render locally. Plain browsers get false and never see this UI. */
type Internals = { invoke<T>(cmd: string, args?: unknown): Promise<T> };
const internals = (): Internals | undefined => (typeof window === "undefined" ? undefined : (window as unknown as { __TAURI_INTERNALS__?: Internals }).__TAURI_INTERNALS__);
export const isDesktop = () => !!internals();

/** Clip ids the EDL needs, in the order of appearance by track: video, b-roll, then music. */
export function clipIdsOf(edl: EditList): string[] {
  const order = ["video", "broll", "music"] as const;
  const ids: string[] = [];
  for (const track of order) for (const it of edl.items) if (it.track === track && it.clipId && !ids.includes(it.clipId)) ids.push(it.clipId);
  return ids;
}
/** Assigns picked files to the EDL's clip ids in order. Returns the missing ids when there are not enough files. */
export function assignClips(edl: EditList, files: string[]): { clips: Record<string, string>; missing: string[] } {
  const ids = clipIdsOf(edl);
  const clips: Record<string, string> = {};
  ids.forEach((id, i) => { if (files[i]) clips[id] = files[i]; });
  return { clips, missing: ids.filter((id) => !clips[id]) };
}
/** What the desktop app receives: the exact ffmpeg arguments (validated again in Rust) and the captions file. */
export function renderRequest(edlInput: unknown, clips: Record<string, string>, outName: string) {
  const edl = parseEdl(edlInput);
  const hasCaps = edl.items.some((i) => i.track === "captions");
  return { args: buildArgs({ edl, clips, out: outName }, hasCaps ? "captions.srt" : null), srt: hasCaps ? toSrt(edl) : null };
}
export const outputName = (base: string, at = new Date()) => `${base.replace(/[^A-Za-z0-9-]+/g, "-").slice(0, 40) || "reel"}-${at.toISOString().slice(0, 16).replace(/[-:T]/g, "")}.mp4`;

export async function pickFootage(): Promise<string[]> { return (await internals()!.invoke<string[]>("pick_footage")) ?? []; }
export async function renderLocal(edl: unknown, clips: Record<string, string>, outName: string): Promise<string> {
  return internals()!.invoke<string>("render_local", { req: renderRequest(edl, clips, outName) });
}
