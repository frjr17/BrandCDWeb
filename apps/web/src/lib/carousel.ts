/** Shortens a slide fact locally: keeps the first sentence, or the first ~60% of the words when it is already one sentence. */
export function shorten(text: string): string {
  const clean = text.trim().replace(/\s+/g, " ");
  const sentences = clean.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) ?? [clean];
  if (sentences.length > 1) return sentences[0] ?? clean;
  const words = clean.replace(/[.!?]+$/, "").split(" ");
  if (words.length <= 6) return clean;
  return `${words.slice(0, Math.max(6, Math.ceil(words.length * 0.6))).join(" ").replace(/[,;:]+$/, "")}.`;
}
