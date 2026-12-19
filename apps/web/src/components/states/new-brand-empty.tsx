"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { Brand } from "@brandcd/domain";
import { Button, Card, cx } from "@/components/ui";

/** Empty state for a brand with no posts: 3 onboarding steps driven by `brand.onboarding`. */
export function NewBrandEmpty({ brand }: { brand: Brand }) {
  const t = useTranslations("states.empty");
  const [opened, setOpened] = useState(false);
  const ob = brand.onboarding ?? { guideRead: false, accountsConnected: 0, accountsTotal: 4 };
  const accountsDone = ob.accountsConnected >= ob.accountsTotal;
  const steps = [
    { label: t("step1"), done: ob.guideRead, current: !ob.guideRead },
    { label: t("step2", { done: ob.accountsConnected, total: ob.accountsTotal }), done: accountsDone, current: ob.guideRead && !accountsDone },
    { label: t("step3"), done: false, current: ob.guideRead && accountsDone },
  ];
  return (
    <Card as="section" aria-label={t("tag")} className="flex min-w-0 flex-[1_1_440px] flex-col gap-3.5 p-[22px]">
      <span className="text-[11px] font-bold tracking-[0.08em] text-muted">{t("tag")}</span>
      <h2 className="m-0 text-xl">{t("title", { brand: brand.name })}</h2>
      <ol className="m-0 flex list-none flex-col gap-2.5 p-0 text-sm">
        {steps.map((s, i) => (
          <li key={i} className={cx("flex items-center gap-2.5", !s.done && !s.current && "text-muted")}>
            <span aria-hidden className={cx("grid size-[22px] place-items-center rounded-full text-xs font-bold", s.done ? "bg-ok text-bg" : s.current ? "border-[1.5px] border-accent text-accent" : "border-[1.5px] border-line")}>{i + 1}</span>
            <span>{s.label}</span>
            <span className="sr-only">{s.done ? t("stepDone") : t("stepPending")}</span>
          </li>
        ))}
      </ol>
      <Button variant="primary" className="self-start" onClick={() => setOpened(true)}>{t("connect")}</Button>
      <span aria-live="polite" className="text-[13px] text-muted">{opened ? t("connecting") : ""}</span>
    </Card>
  );
}
