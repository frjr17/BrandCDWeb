import { timingSafeEqual } from "node:crypto";
import { createMockAdapters } from "@brandcd/adapters";
import { adminDb } from "@/lib/firebase/admin";
import { runPulseCollect } from "@/lib/pulse-core";

/** Called by Cloud Scheduler (hourly) with `Authorization: Bearer $CRON_SECRET`. Mock sources only (D16). */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32) return Response.json({ error: "server-misconfigured" }, { status: 500 });
  const given = Buffer.from(req.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "");
  const want = Buffer.from(secret);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return Response.json({ error: "unauthenticated" }, { status: 401 });
  try { return Response.json(await runPulseCollect(adminDb(), createMockAdapters().pulse)); }
  catch (e) { console.error("pulse collect", e instanceof Error ? e.message : e); return Response.json({ error: "collect-failed" }, { status: 500 }); }
}
