"use client";
import { useTranslations } from "next-intl";
import { Card, cx } from "@/components/ui";

export type AiStep = { label: string; status: "done" | "working" | "next" };

/** Progress list for a long AI job. Progress is the share of finished steps plus half of the running one. */
export function AiWorking({ title, steps }: { title: string; steps: AiStep[] }) {
  const t = useTranslations("states.working");
  const pct = Math.round(((steps.filter((s) => s.status === "done").length + steps.filter((s) => s.status === "working").length / 2) / Math.max(steps.length, 1)) * 100);
  const tone = { done: "text-ok", working: "text-accent", next: "text-muted" } as const;
  return (
    <Card as="section" aria-label={t("tag")} className="flex min-w-0 flex-[1_1_440px] flex-col gap-3.5 p-[22px]">
      <span className="text-[11px] font-bold tracking-[0.08em] text-muted">{t("tag")}</span>
      <h2 className="m-0 text-xl">{t("title", { title })}</h2>
      <div role="progressbar" aria-label={t("progress")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-2 overflow-hidden rounded-full bg-line">
        <span className="block h-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
        {steps.map((s) => (
          <li key={s.label} className={cx("flex justify-between gap-3", s.status === "next" && "text-muted")}>
            <span>{s.label}</span><span className={tone[s.status]}>{t(s.status === "done" ? "done" : s.status === "working" ? "now" : "next")}</span>
          </li>
        ))}
      </ul>
      <span className="text-[13px] text-muted">{t("left")}</span>
    </Card>
  );
}
