import type { BrandKit } from "@brandcd/domain";
import type { ExtractedKit } from "@brandcd/ai";

export type { ExtractedKit };
const uniq = <T,>(a: T[], key: (x: T) => string) => { const seen = new Set<string>(); return a.filter((x) => { const k = key(x).trim().toLowerCase(); if (!k || seen.has(k)) return false; seen.add(k); return true; }); };

/** Adds what the guide says to the current kit. Never removes or overwrites: a person reviews and edits afterwards. */
export function mergeKit(kit: BrandKit, ex: ExtractedKit): BrandKit {
  return {
    ...kit,
    colors: uniq([...kit.colors, ...ex.colors], (c) => c.hex),
    fonts: uniq([...kit.fonts, ...ex.fonts], (f) => f.family),
    rules: uniq([...kit.rules, ...ex.rules], (r) => `${r.kind}:${r.text}`),
    bannedWords: uniq([...kit.bannedWords, ...ex.bannedWords], (w) => w),
    requiredNotes: uniq([...kit.requiredNotes, ...ex.requiredNotes], (n) => n),
    avoidTopics: uniq([...kit.avoidTopics, ...ex.avoidTopics], (n) => n),
  };
}

export async function toBase64(file: Blob): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}
