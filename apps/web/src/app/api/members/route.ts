import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { guarded, requireMember } from "@/lib/server-auth";
import { grantMember, listMembers } from "@/lib/members-core";

/** GET: list members. POST: invite or change a member. Owner of all brands only. */
export const GET = (req: Request) => guarded(async () => Response.json({ members: await listMembers(adminDb(), await requireMember(req).then(callerOf)) }));
export const POST = (req: Request) => guarded(async () => {
  const caller = callerOf(await requireMember(req));
  const b = (await req.json().catch(() => ({}))) as { email?: string; role?: string; brandIds?: string[] | "all" };
  return Response.json(await grantMember(adminAuth(), adminDb(), caller, b));
});
const callerOf = (a: Awaited<ReturnType<typeof requireMember>>) => ({ uid: a.uid, member: a.member });
