"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { checkText, type Brand, type Check } from "@brandcd/domain";
import { Button, Card, Label, cx } from "@/components/ui";

/**
 * Pre-approval check. Runs `checkText` on a local copy of the caption so "Fix the caption with AI"
 * (mock: swaps "¡Agende hoy!" for "Agende su consulta.") can re-run it. `claims` are claim hints
 * (already translated) that need an Approver; "Ask Approver to check" only marks them requested.
 */
export function ComplianceCheck({ brand, post, caption, claims = [] }: { brand: Brand; post: string; caption: string; claims?: string[] }) {
  const t = useTranslations("states.check");
  const [text, setText] = useState(caption);
  const [asked, setAsked] = useState(false);
  const checks = useMemo(() => checkText(brand, text, { claimHints: claims }), [brand, text, claims]);
  const open = checks.filter((c) => c.severity !== "ok").length;
  const fixable = checks.some((c) => c.id === "excl");
  // TODO(P3): replace the mock rewrite with @brandcd/ai.
  const fix = () => setText((s) => s.replace(/¡Agende hoy!/g, "Agende su consulta."));
  const row = (c: Check) => {
    if (c.severity === "ok") return { label: t("ok"), tone: "text-ok", title: t("noteOk"), detail: "" };
    if (c.kind === "claim") return { label: t("claim"), tone: "text-danger", title: t("claimTitle"), detail: asked ? t("claimRequested") : t("claimDetail") };
    if (c.kind === "required-note") return { label: t("brandRule"), tone: "text-danger", title: t("noteMissing"), detail: c.detail };
    if (c.id === "excl") return { label: t("brandRule"), tone: "text-danger", title: t("exclTitle", { found: c.title.replace(/^Uses “|”$/g, "") }), detail: t("exclDetail", { brand: brand.name }) };
    return { label: t("brandRule"), tone: "text-danger", title: c.title, detail: c.detail };
  };
  return (
    <Card as="section" aria-label={t("tag")} className="flex min-w-0 flex-[1_1_440px] flex-col gap-3.5 border-accent p-[22px]">
      <span className="text-[11px] font-bold tracking-[0.08em] text-accent">{t("tag")}</span>
      <h2 className="m-0 text-xl">{t("title", { count: open, post })}</h2>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`cap-${brand.id}`}>{t("captionLabel")}</Label>
        <p id={`cap-${brand.id}`} className="m-0 rounded-rs border border-line bg-bg p-3 text-[13px]">{text}</p>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-sm">
        {checks.map((c) => {
          const r = row(c);
          return (
            <li key={c.id} className="flex flex-col">
              <span><strong className={r.tone}>{r.label}</strong> · {r.title}</span>
              {r.detail && <span className="text-[13px] text-muted">{r.detail}</span>}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-2.5">
        <Button variant="primary" onClick={fix} disabled={!fixable}>{t("fix")}</Button>
        <Button onClick={() => setAsked(true)} disabled={asked || claims.length === 0} className={cx(asked && "text-ok")}>{asked ? t("asked") : t("ask")}</Button>
      </div>
      <span aria-live="polite" className="text-[13px] text-ok">{asked ? t("askedStatus", { brand: brand.name }) : !fixable && text !== caption ? t("fixed") : ""}</span>
    </Card>
  );
}
