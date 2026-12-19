import type { Role } from "./types";

export type Action =
  | "brand.create" | "brand.delete" | "member.invite" | "billing.manage"
  | "brandkit.edit" | "idea.write" | "post.edit" | "post.send_for_approval" | "post.approve" | "post.comment"
  | "post.schedule" | "inbox.reply" | "insights.read" | "pulse.read" | "approver.link.create" | "check.override";

/** D6 matrix. Enforced in Firestore rules AND server code; this is the single source for UI and server checks. */
const MATRIX: Record<Role, Action[]> = {
  owner: ["brand.create", "brand.delete", "member.invite", "billing.manage", "brandkit.edit", "idea.write", "post.edit", "post.send_for_approval", "post.schedule", "inbox.reply", "insights.read", "pulse.read", "approver.link.create", "check.override", "post.comment"],
  editor: ["brandkit.edit", "idea.write", "post.edit", "post.send_for_approval", "post.schedule", "inbox.reply", "insights.read", "pulse.read", "approver.link.create", "post.comment"],
  approver: ["post.approve", "post.comment"],
};
export const can = (role: Role, action: Action) => MATRIX[role].includes(action);
export const canSeeBrand = (m: { role: Role; brandIds: string[] | "all" }, brandId: string) => m.brandIds === "all" || m.brandIds.includes(brandId);
/** Screens an approver may open: nothing but their approval link. */
export const approverRoutes = (): string[] => ["/a/"];
