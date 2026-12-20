import { can, canSeeBrand } from "@brandcd/domain";
import { adminDb } from "@/lib/firebase/admin";
import { guarded, requireMember } from "@/lib/server-auth";
import { revokeLink } from "@/lib/approval-core";

/** Revoke one approver link. Staff of that link's brand only. */
export const DELETE = (req: Request, ctx: { params: Promise<{ jti: string }> }) => guarded(async () => {
  const a = await requireMember(req);
  const { jti } = await ctx.params;
  const snap = await adminDb().doc(`approvalLinks/${jti}`).get();
  const brandId = snap.data()?.brandId as string | undefined;
  if (!snap.exists || !brandId) return Response.json({ error: "not-found" }, { status: 404 });
  if (!can(a.member.role, "approver.link.create") || !canSeeBrand(a.member, brandId)) return Response.json({ error: "forbidden" }, { status: 403 });
  await revokeLink(adminDb(), jti);
  return Response.json({ ok: true });
});
