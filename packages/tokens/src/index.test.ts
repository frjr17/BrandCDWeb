import { describe, it, expect } from "vitest";
import { BRANDCD_KIT, LEGALITY_KIT, deriveTheme, contrast, ensureContrast } from "./index";

describe("tokens", () => {
  it("keeps canvas values for both shipped themes", () => {
    const b = deriveTheme(BRANDCD_KIT).tokens;
    expect([b.bg, b.ink, b.accent, b.r]).toEqual(["#0B0B0C", "#F4F2EE", "#FF6A3D", "12px"]);
    const l = deriveTheme(LEGALITY_KIT).tokens;
    expect([l.bg, l.accent, l.r, l.rs]).toEqual(["#0A202A", "#E29F25", "0px", "0px"]);
  });
  it("shipped themes need no contrast fixes", () => {
    expect(deriveTheme(BRANDCD_KIT).warnings).toEqual([]);
    expect(deriveTheme(LEGALITY_KIT).warnings).toEqual([]);
  });
  it("repairs a low-contrast kit and reports it", () => {
    const d = deriveTheme({ ...BRANDCD_KIT, id: "bad", accent: "#2A2A2E", muted: "#333338" });
    expect(d.warnings.length).toBeGreaterThan(0);
    expect(contrast(d.tokens.accent, d.tokens.s2)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(d.tokens.muted, d.tokens.s2)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(d.tokens.on, d.tokens.accent)).toBeGreaterThanOrEqual(4.5);
  });
  it("works for a light kit", () => {
    const d = deriveTheme({ id: "l", name: "Light", bg: "#FFFFFF", ink: "#111111", accent: "#C2410C", displayFont: "serif", bodyFont: "sans-serif", radius: 8 });
    expect(contrast(d.tokens.ink, d.tokens.s2)).toBeGreaterThanOrEqual(4.5);
  });
  it("ensureContrast leaves good colors alone", () => {
    expect(ensureContrast("#FFFFFF", "#000000")).toEqual({ color: "#FFFFFF", adjusted: false });
  });
});
