import { describe, it, expect } from "vitest";
import { parseClaims, claimsFor } from "./claims";

describe("parseClaims", () => {
  it("reads prefixed claims and maps * to all brands", () => {
    expect(parseClaims({ bcd_role: "owner", bcd_brands: ["*"] })).toEqual({ role: "owner", brandIds: "all" });
    expect(parseClaims({ bcd_role: "approver", bcd_brands: ["legality"] })).toEqual({ role: "approver", brandIds: ["legality"] });
  });
  it("ignores claims from other apps and malformed values", () => {
    expect(parseClaims({ role: "owner", brands: ["*"] })).toBeNull();
    expect(parseClaims({ bcd_role: "superadmin", bcd_brands: ["*"] })).toBeNull();
    expect(parseClaims({ bcd_role: "editor", bcd_brands: "legality" })).toBeNull();
    expect(parseClaims({})).toBeNull();
  });
});

describe("claimsFor", () => {
  it("round-trips through parseClaims", () => {
    expect(parseClaims(claimsFor("editor", "all"))).toEqual({ role: "editor", brandIds: "all" });
    expect(parseClaims(claimsFor("approver", ["legality"]))).toEqual({ role: "approver", brandIds: ["legality"] });
  });
  it("an approver must have exactly one brand", () => {
    expect(() => claimsFor("approver", "all")).toThrow();
    expect(() => claimsFor("approver", ["a", "b"])).toThrow();
  });
});
