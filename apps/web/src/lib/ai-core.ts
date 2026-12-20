import type { Firestore } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { PROMPT_VERSIONS, brandCheck, extractBrandKitSafe, planMonth, providerFor, configFromEnv, suggestIdeas, suggestProposals, type LLMProvider, type LLMResponse } from "@brandcd/ai";
import { can, canSeeBrand, type Action, type Brand, type Role } from "@brandcd/domain";

/**
 * Server-side AI tasks. Pure over (db, env): the route handler only authenticates and calls this.
 * Every call: role check, brand scope check, per-brand monthly token budget, usage log. Keys never leave the server.
 */
export type AiTaskName = "ideas" | "brand-check" | "brand-kit" | "proposals" | "plan-month";
export class AiError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}
const ACTION: Record<AiTaskName, Action> = { ideas: "idea.write", proposals: "idea.write", "plan-month": "post.edit", "brand-check": "post.edit", "brand-kit": "brandkit.edit" };
const PROMPT: Record<AiTaskName, string> = { ideas: PROMPT_VERSIONS.ideas, proposals: PROMPT_VERSIONS.proposals, "plan-month": PROMPT_VERSIONS.planMonth, "brand-check": PROMPT_VERSIONS.brandCheck, "brand-kit": PROMPT_VERSIONS.brandKit };
const PlanInputSchema = z.object({ goal: z.number().int().min(1).max(60), topics: z.array(z.object({ id: z.string().max(40), share: z.number().min(0).max(100) })).min(1).max(8), rhythm: z.array(z.object({ network: z.string().max(20), perWeek: z.number().int().min(0).max(14) })).max(4), campaigns: z.array(z.string().max(120)).max(6).optional() });
const MAX_TEXT = { "brand-check": 5_000, "brand-kit": 40_000, ideas: 2_000, proposals: 2_000, "plan-month": 2_000 } as const;
export const monthKey = (d = new Date()) => d.toISOString().slice(0, 7);

type Deps = { db: Firestore; env: Record<string, string | undefined>; fetch?: typeof fetch; provider?: LLMProvider; now?: Date };
type Caller = { uid: string; member: { role: Role; brandIds: string[] | "all" } };
type Input = { brandId?: string; text?: string; brandName?: string; count?: number; note?: string; plan?: unknown };

/** Wraps a provider so each call is metered and checked against the budget. */
function metered(inner: LLMProvider, used: { n: number; model?: string }, budget: number): LLMProvider {
  return {
    id: inner.id,
    async complete(req) {
      if (used.n >= budget) throw new AiError(429, "budget-exceeded");
      const r: LLMResponse = await inner.complete(req);
      used.n += (r.usage?.input ?? 0) + (r.usage?.output ?? 0);
      used.model = r.model;
      return r;
    },
  };
}

export async function runAiTask(deps: Deps, task: AiTaskName, caller: Caller, input: Input) {
  if (!(task in ACTION)) throw new AiError(404, "unknown-task");
  if (!input.brandId || !can(caller.member.role, ACTION[task]) || !canSeeBrand(caller.member, input.brandId)) throw new AiError(403, "forbidden");
  const text = (input.text ?? "").trim();
  if (task !== "ideas" && task !== "plan-month" && !text) throw new AiError(400, "text-required");
  const plan = task === "plan-month" ? PlanInputSchema.safeParse(input.plan) : null;
  if (plan && !plan.success) throw new AiError(400, "plan-invalid");
  if (text.length > MAX_TEXT[task]) throw new AiError(413, "text-too-long");

  const snap = await deps.db.doc(`brands/${input.brandId}`).get();
  if (!snap.exists) throw new AiError(404, "brand-not-found");
  const brand = { ...snap.data(), id: snap.id } as Brand;

  const key = monthKey(deps.now);
  const usageRef = deps.db.doc(`brands/${input.brandId}/aiUsage/${key}`);
  const budget = Number(deps.env.AI_MONTHLY_TOKEN_BUDGET ?? 2_000_000);
  const used: { n: number; model?: string } = { n: ((await usageRef.get()).data()?.tokens as number | undefined) ?? 0 };
  const before = used.n;

  const base = deps.provider ?? providerFor(task === "brand-check" ? "brand-check" : task === "brand-kit" ? "brand-kit" : task === "plan-month" ? "proposals" : task, configFromEnv(deps.env), deps.env, deps.fetch);
  const llm = metered(base, used, budget);

  let result: unknown;
  if (task === "ideas") result = { ideas: await suggestIdeas(llm, brand, Math.min(Math.max(input.count ?? 5, 1), 10)) };
  else if (task === "proposals") result = { proposals: await suggestProposals(llm, brand, { title: text, note: input.note?.slice(0, 1000) }) };
  else if (task === "plan-month") result = await planMonth(llm, brand, plan!.data!);
  else if (task === "brand-check") result = await brandCheck(llm, brand, text);
  else result = await extractBrandKitSafe(llm, text, input.brandName ?? brand.name);

  const spent = used.n - before;
  await usageRef.set({ tokens: FieldValue.increment(spent), calls: FieldValue.increment(1), updatedAt: (deps.now ?? new Date()).toISOString() }, { merge: true });
  await deps.db.collection(`brands/${input.brandId}/aiLog`).add({ task, prompt: PROMPT[task], provider: base.id, model: used.model ?? null, tokens: spent, by: caller.uid, at: (deps.now ?? new Date()).toISOString() });
  return { result, usage: { tokens: spent, monthTotal: used.n, budget }, provider: base.id };
}

export async function monthUsage(db: Firestore, brandId: string, env: Record<string, string | undefined>, now = new Date()) {
  const d = (await db.doc(`brands/${brandId}/aiUsage/${monthKey(now)}`).get()).data();
  return { tokens: (d?.tokens as number) ?? 0, calls: (d?.calls as number) ?? 0, budget: Number(env.AI_MONTHLY_TOKEN_BUDGET ?? 2_000_000) };
}
