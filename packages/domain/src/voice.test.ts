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
