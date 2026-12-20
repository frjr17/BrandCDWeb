import { timingSafeEqual } from "node:crypto";
import { createMockAdapters } from "@brandcd/adapters";
import { adminDb } from "@/lib/firebase/admin";
import { runPublishTick } from "@/lib/publish-tick-core";

/** Called by Cloud Scheduler every minute with `Authorization: Bearer $CRON_SECRET`. Mock adapters only (D16). */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32) return Response.json({ error: "server-misconfigured" }, { status: 500 });
  const given = Buffer.from(req.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "");
  const want = Buffer.from(secret);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return Response.json({ error: "unauthenticated" }, { status: 401 });
  try {
    const results = await runPublishTick(adminDb(), new Date().toISOString(), createMockAdapters().publish);
    return Response.json({ ran: results.length, results });
  } catch (e) {
    console.error("publish tick", e instanceof Error ? e.message : e);
    return Response.json({ error: "tick-failed" }, { status: 500 });
  }
}
