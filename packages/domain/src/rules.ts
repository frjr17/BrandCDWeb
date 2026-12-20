import type { Brand, Check } from "./types";

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

/**
 * Deterministic pass of the brand-rules check (D12). A model pass (voice, claims)
 * is layered on top by @brandcd/ai; this part never needs a network call.
 */
/** Informal Spanish second person (tuteo/voseo). Deliberately narrow: words that are unambiguous. */
const INFORMAL_ES = /(?<![\p{L}])(tú|vos|ti|contigo|tienes|puedes|sabes|quieres|necesitas|debes|tu|tus)(?![\p{L}])/iu;

export function checkText(brand: Brand, text: string, opts: { hasRequiredNotes?: boolean; claimHints?: string[] } = {}): Check[] {
  const out: Check[] = [];
  const never = brand.kit.rules.filter((r) => r.kind === "never").map((r) => r.text.toLowerCase());
  const noHype = never.some((t) => t.includes("exclamation"));
  if (noHype && /[!¡]/.test(text)) {
    const m = text.match(/[¡][^!?.]*!?/)?.[0] ?? "!";
    out.push({ id: "excl", severity: "fix", kind: "brand-rule", title: `Uses “${m.trim()}”`, detail: `${brand.name} avoids exclamation marks.` });
  }
  if (never.some((t) => t.includes("emoji")) && EMOJI.test(text)) {
    out.push({ id: "emoji", severity: "fix", kind: "brand-rule", title: "Contains an emoji", detail: `${brand.name} does not use emoji.` });
  }
  // Spanish brands whose rules ask for "usted": flag informal second person (tú / vos forms).
  if (brand.contentLanguage === "es" && brand.kit.rules.some((r) => r.kind === "always" && /\busted\b/i.test(r.text)) && INFORMAL_ES.test(text)) {
    const m = text.match(INFORMAL_ES)?.[0] ?? "tú";
    out.push({ id: "usted", severity: "fix", kind: "brand-rule", title: `Informal address “${m}”`, detail: `${brand.name} speaks to the reader as “usted”.` });
  }
  for (const w of brand.kit.bannedWords) {
    if (new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text)) {
      out.push({ id: `ban-${w}`, severity: "fix", kind: "brand-rule", title: `Banned word “${w}”`, detail: "Remove or rephrase." });
    }
  }
  for (const note of brand.kit.requiredNotes) {
    const present = opts.hasRequiredNotes ?? text.toLowerCase().includes(note.toLowerCase().slice(0, 24));
    out.push(present
      ? { id: `note-${note.slice(0, 8)}`, severity: "ok", kind: "required-note", title: "Required note is present", detail: note }
      : { id: `note-${note.slice(0, 8)}`, severity: "fix", kind: "required-note", title: "Required note is missing", detail: note });
  }
  for (const hint of opts.claimHints ?? []) {
    out.push({ id: `claim-${hint.slice(0, 8)}`, severity: "review", kind: "claim", title: hint, detail: "Needs an Approver’s check before the client sees it." });
  }
  return out;
}

export const CLAIM_PATTERNS = [/requisit/i, /garantiz/i, /\b\d+\s*años\b/i, /sin (necesidad|requisito)/i, /aprobad[oa] en/i];
export function detectClaims(text: string): string[] {
  return CLAIM_PATTERNS.some((p) => p.test(text)) ? ["States a requirement or an eligibility rule"] : [];
}
export const hasBlockers = (checks: Check[]) => checks.some((c) => c.severity === "fix");
export const needsReview = (checks: Check[]) => checks.some((c) => c.severity === "review");
