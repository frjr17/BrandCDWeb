import { NextResponse } from "next/server";
import { can, canSeeBrand } from "@brandcd/domain";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { parseClaims } from "@/lib/claims";
import { issueLink } from "@/lib/approval-core";

/** Staff (owner/editor) create an approval link for one brand. Requires a Brand CD ID token. */
export async function POST(req: Request) {
  const secret = process.env.APPROVAL_LINK_SECRET;
  if (!secret || secret.length < 32) return NextResponse.json({ error: "server-misconfigured" }, { status: 500 });
  const bearer = req.headers.get("authorization")?.replace(/^Bearer /i, "");
  if (!bearer) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  let decoded;
  try { decoded = await adminAuth().verifyIdToken(bearer, true); } catch { return NextResponse.json({ error: "unauthenticated" }, { status: 401 }); }
  const member = parseClaims(decoded as unknown as Record<string, unknown>);
  const body = (await req.json().catch(() => null)) as { brandId?: string; postIds?: string[] } | null;
  if (!member || !body?.brandId || !can(member.role, "approver.link.create") || !canSeeBrand(member, body.brandId))
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ttl = Number(process.env.APPROVAL_LINK_TTL_DAYS ?? 14);
  const { token, exp } = await issueLink(adminDb(), secret, { brandId: body.brandId, postIds: body.postIds, createdBy: decoded.uid, ttlDays: ttl });
  return NextResponse.json({ token, path: `/a/${token}`, expiresAt: exp * 1000 });
}

/** GET ?brandId=: the brand's links (newest first). The signed token is never stored, so it cannot be listed again. */
export async function GET(req: Request) {
  const bearer = req.headers.get("authorization")?.replace(/^Bearer /i, "");
  if (!bearer) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  let decoded;
  try { decoded = await adminAuth().verifyIdToken(bearer, true); } catch { return NextResponse.json({ error: "unauthenticated" }, { status: 401 }); }
  const member = parseClaims(decoded as unknown as Record<string, unknown>);
  const brandId = new URL(req.url).searchParams.get("brandId");
  if (!member || !brandId || !can(member.role, "approver.link.create") || !canSeeBrand(member, brandId)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const q = await adminDb().collection("approvalLinks").where("brandId", "==", brandId).get();
  const now = Date.now();
  const links = q.docs.map((d) => { const x = d.data(); return { jti: d.id, createdAt: x.createdAt as string, expiresAt: (x.exp as number) * 1000, revoked: !!x.revoked, active: !x.revoked && (x.exp as number) * 1000 > now }; })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 20);
  return NextResponse.json({ links });
}
