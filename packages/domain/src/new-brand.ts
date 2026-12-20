import { BRANDCD_KIT } from "@brandcd/tokens";
import type { Brand, Locale } from "./types";

/** Lowercase, accent-free, dash-separated id from a brand name; unique among `taken`. */
export function brandSlug(name: string, taken: string[] = []): string {
  const base = name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) || "brand";
  let id = base, n = 2;
  while (taken.includes(id)) id = `${base}-${n++}`;
  return id;
}
const initialsOf = (name: string) => {
  const w = name.trim().split(/\s+/).filter(Boolean);
  return ((w.length > 1 ? w[0]![0]! + w[1]![0]! : (w[0] ?? "B").slice(0, 2)) || "B").toUpperCase();
};

/** A fresh brand: empty kit, Brand CD look until a guide is uploaded, nothing connected, onboarding open. */
export function newBrand(name: string, contentLanguage: Locale, taken: string[] = []): Brand {
  const id = brandSlug(name, taken);
  return {
    id, name: name.trim(), initials: initialsOf(name), networks: [], connected: [], expired: [], contentLanguage,
    kit: { colors: [], fonts: [], logos: [], rules: [], bannedWords: [], requiredNotes: [], avoidTopics: [], templates: [], source: "", themeId: id },
    theme: { ...BRANDCD_KIT, id, name: name.trim() },
    stats: { scheduledThisWeek: 0, waitingApproval: 0, lastPostDaysAgo: 0 },
    onboarding: { guideRead: false, accountsConnected: 0, accountsTotal: 0 },
  };
}
