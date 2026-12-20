import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { HttpError, requireMember } from "@/lib/server-auth";
import { pdfToText } from "@/lib/pdf-text";
import { AiError, runAiTask, type AiTaskName } from "@/lib/ai-core";

/** POST /api/ai/{ideas|brand-check|brand-kit}: signed-in staff only; the model key stays on the server. */
export async function POST(req: Request, ctx: { params: Promise<{ task: string }> }) {
  try {
    const { task } = await ctx.params;
    const who = await requireMember(req);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    let text = str(body.text);
    if (task === "brand-kit" && str(body.pdfBase64)) {
      try { text = await pdfToText(str(body.pdfBase64)!); } catch { return NextResponse.json({ error: "pdf-unreadable" }, { status: 422 }); }
      if (!text) return NextResponse.json({ error: "pdf-no-text" }, { status: 422 });
    }
    const out = await runAiTask({ db: adminDb(), env: process.env }, task as AiTaskName, who,
      { brandId: str(body.brandId), text, brandName: str(body.brandName), count: typeof body.count === "number" ? body.count : undefined, note: str(body.note), plan: body.plan });
    return NextResponse.json(out);
  } catch (e) {
    if (e instanceof HttpError || e instanceof AiError) return NextResponse.json({ error: e.code }, { status: e.status });
    console.error("ai route", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "ai-failed" }, { status: 502 });
  }
}
const str = (v: unknown) => (typeof v === "string" ? v : undefined);
