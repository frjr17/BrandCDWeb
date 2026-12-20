import { describe, expect, it } from "vitest";
import { BRANDS } from "./seed";
import { checkText } from "./rules";

const legality = BRANDS.find((b) => b.id === "legality")!;
const fixes = (t: string) => checkText(legality, t).filter((c) => c.severity === "fix").map((c) => c.id);
describe("Legality voice: usted, no tuteo", () => {
  it("flags tú and tuteo verb forms, including accented words", () => {
    expect(fixes("Si tú quieres abrir una empresa, puedes empezar hoy")).toContain("usted");
    expect(fixes("Tienes dudas sobre su visa")).toContain("usted");
  });
  it("accepts usted and does not trip on words that merely contain these letters", () => {
    expect(fixes("Usted puede consultar los requisitos vigentes. Estudio, tutela y atuendo no cuentan.")).not.toContain("usted");
  });
  it("does not apply to English brands", () => {
    const pl = BRANDS.find((b) => b.id === "pocketledger")!;
    expect(checkText(pl, "You can track tu budget").some((c) => c.id === "usted")).toBe(false);
  });
});

import { createMemoryRepo } from "./store";
describe("data deletion", () => {
  it("deletePerson erases every thread with that person in that brand only", () => {
    const repo = createMemoryRepo();
    const t = repo.get().threads.find((x) => x.brandId === "legality")!;
    const before = repo.get().threads.length;
    const n = repo.deletePerson("legality", t.person);
    expect(n).toBeGreaterThan(0);
    expect(repo.get().threads.length).toBe(before - n);
    expect(repo.get().threads.some((x) => x.brandId === "legality" && x.person === t.person)).toBe(false);
    expect(repo.deletePerson("legality", t.person)).toBe(0);
    expect(repo.deletePerson("aldia", "nobody")).toBe(0);
  });
});
