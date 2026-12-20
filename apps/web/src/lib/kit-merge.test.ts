import { describe, expect, it } from "vitest";
import { BRANDS } from "@brandcd/domain";
import { mergeKit } from "./kit-merge";

const kit = BRANDS.find((b) => b.id === "legality")!.kit;
const ex = { colors: [{ name: "Nuevo", hex: "#112233", note: "" }, { name: "dup", hex: kit.colors[0]!.hex, note: "" }], fonts: [], rules: [{ kind: "never" as const, text: "Prometer resultados" }, kit.rules[0]!],
  bannedWords: ["garantizado", kit.bannedWords[0] ?? "x"], requiredNotes: [], avoidTopics: [], radius: 8 };
describe("mergeKit", () => {
  it("adds new items and never removes or duplicates existing ones", () => {
    const m = mergeKit(kit, ex);
    expect(m.colors.length).toBe(kit.colors.length + 1);
    expect(m.rules.length).toBe(kit.rules.length + 1);
    expect(m.bannedWords).toContain("garantizado");
    expect(new Set(m.bannedWords.map((w) => w.toLowerCase())).size).toBe(m.bannedWords.length);
    for (const c of kit.colors) expect(m.colors).toContainEqual(c);
  });
});
