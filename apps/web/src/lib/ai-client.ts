"use client";
import { useCallback } from "react";
import { useSession } from "./auth";

export type AiTask = "ideas" | "brand-check" | "brand-kit" | "proposals" | "plan-month";
export type AiResult<T> = { ok: true; result: T; usage: { tokens: number; monthTotal: number; budget: number } } | { ok: false; error: string };

/**
 * Calls a server AI route with the signed-in user's token. Returns `null` in demo mode (no real session),
 * so screens keep their sample behaviour there. Errors come back as codes: budget-exceeded, forbidden, ai-failed...
 */
export function useAi() {
  const { session } = useSession();
  const live = session.status === "ready";
  const call = useCallback(async <T,>(task: AiTask, body: Record<string, unknown>): Promise<AiResult<T> | null> => {
    if (session.status !== "ready") return null;
    try {
      const token = await session.user.getIdToken();
      const r = await fetch(`/api/ai/${task}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) return { ok: false, error: j.error ?? "ai-failed" };
      return { ok: true, ...(j as object) } as AiResult<T>;
    } catch { return { ok: false, error: "network" }; }
  }, [session]);
  return { live, call };
}
