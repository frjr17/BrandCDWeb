import { describe, expect, it } from "vitest";
import { brandSlug, newBrand } from "./new-brand";

describe("newBrand", () => {
  it("builds a usable empty brand", () => {
    const b = newBrand("  Café Ñandú  ", "es", ["legality"]);
    expect(b).toMatchObject({ id: "cafe-nandu", name: "Café Ñandú", initials: "CÑ", contentLanguage: "es", connected: [] });
    expect(b.theme.id).toBe("cafe-nandu"); expect(b.kit.rules).toEqual([]);
  });
  it("keeps ids unique and never empty", () => {
    expect(brandSlug("Legality", ["legality", "legality-2"])).toBe("legality-3");
    expect(brandSlug("!!!")).toBe("brand");
  });
});
