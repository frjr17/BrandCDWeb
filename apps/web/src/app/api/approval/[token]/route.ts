import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { ApprovalError, decide, resolveLink, waitingPosts, type Decision } from "@/lib/approval-core";

const secret = () => process.env.APPROVAL_LINK_SECRET ?? "";
const status = (r: string) => (r === "expired" ? 410 : 401);
type Ctx = { params: Promise<{ token: string }> };

/** What an approver sees: their brand and the posts waiting for them. Nothing else. */
export async function GET(_: Request, { params }: Ctx) {
  const r = await resolveLink(adminDb(), secret(), (await params).token);
  if (!r.ok) return NextResponse.json({ error: r.reason }, { status: status(r.reason) });
  return NextResponse.json(await waitingPosts(adminDb(), r.claims), { headers: { "cache-control": "no-store" } });
}
export async function POST(req: Request, { params }: Ctx) {
  const db = adminDb();
  const r = await resolveLink(db, secret(), (await params).token);
  if (!r.ok) return NextResponse.json({ error: r.reason }, { status: status(r.reason) });
  const d = (await req.json().catch(() => null)) as Decision | null;
  if (!d || typeof d.postId !== "string" || !["approve", "changes"].includes(d.action)) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  try { return NextResponse.json({ post: await decide(db, r.claims, d) }); }
  catch (e) { if (e instanceof ApprovalError) return NextResponse.json({ error: e.code, message: e.message }, { status: e.code === "forbidden" ? 403 : e.code === "not-found" ? 404 : 409 }); throw e; }
}
