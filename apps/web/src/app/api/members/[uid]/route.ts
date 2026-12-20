import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { guarded, requireMember } from "@/lib/server-auth";
import { removeMember } from "@/lib/members-core";

export const DELETE = (req: Request, ctx: { params: Promise<{ uid: string }> }) => guarded(async () => {
  const a = await requireMember(req);
  await removeMember(adminAuth(), adminDb(), { uid: a.uid, member: a.member }, (await ctx.params).uid);
  return Response.json({ ok: true });
});
