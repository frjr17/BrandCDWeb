import { describe, expect, it } from "vitest";
import { shorten } from "./carousel";

describe("shorten", () => {
  it("keeps the first sentence when there are several", () => {
    expect(shorten("No hay una edad mínima. Lo que se evalúa es la pensión vitalicia y su documentación.")).toBe("No hay una edad mínima.");
  });
  it("trims a long single sentence", () => {
    const out = shorten("Un expediente completo evita retrasos y permite revisar cada documento con tiempo suficiente.");
    expect(out.endsWith(".")).toBe(true);
    expect(out.split(" ").length).toBeLessThan(13);
  });
  it("leaves short text alone", () => {
    expect(shorten("Es corto.")).toBe("Es corto.");
  });
});
