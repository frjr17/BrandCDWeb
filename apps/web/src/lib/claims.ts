import type { Role } from "@brandcd/domain";

export function parseClaims(c: Record<string, unknown>): { role: Role; brandIds: string[] | "all" } | null {
  const role = c.bcd_role, brands = c.bcd_brands;
  if (role !== "owner" && role !== "editor" && role !== "approver") return null;
  if (!Array.isArray(brands) || brands.some((b) => typeof b !== "string")) return null;
  return { role, brandIds: (brands as string[]).includes("*") ? "all" : (brands as string[]) };
}


export type MemberClaims = { bcd_role: Role; bcd_brands: string[] };
/** The shape written to a member's token. `*` means all brands; an approver belongs to exactly one brand. */
export function claimsFor(role: Role, brandIds: string[] | "all"): MemberClaims {
  if (role === "approver" && (brandIds === "all" || brandIds.length !== 1)) throw new Error("An approver belongs to exactly one brand");
  return { bcd_role: role, bcd_brands: brandIds === "all" ? ["*"] : brandIds };
}
