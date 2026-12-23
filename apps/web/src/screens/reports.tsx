"use client";
import { useMemo, useState, type CSSProperties } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { COMPETITORS, INSIGHTS } from "@brandcd/domain";
import { deriveTheme, toCssVars } from "@brandcd/tokens";
import { Button, PageHeader, cx } from "@/components/ui";
import { Reveal } from "@/components/motion";
import { useCurrentBrand, useData } from "@/lib/providers";

const SECTIONS = ["summary", "results", "top", "competitors", "allPosts", "plan"] as const;
type Section = (typeof SECTIONS)[number];

export function ReportsScreen() {
  const t = useTranslations("reports");
  const f = useFormatter();
  const brand = useCurrentBrand();
  const { posts, today } = useData();
  const [on, setOn] = useState<Record<Section, boolean>>({ summary: true, results: true, top: true, competitors: true, allPosts: false, plan: true });
  const [status, setStatus] = useState("");
  const style = useMemo(() => (brand ? (toCssVars(deriveTheme(brand.theme).tokens) as CSSProperties) : undefined), [brand]);
  if (!brand) return null;
  const month = f.dateTime(new Date(`${today}T12:00:00`), { month: "long", year: "numeric" });
  const kpis = INSIGHTS.kpis.slice(0, 3);
  const published = posts.filter((p) => p.brandId === brand.id && ["published", "scheduled", "approved"].includes(p.state));
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setStatus(t("linkCopied")); } catch { setStatus(t("linkFailed")); }
  };

  return (
    <>
      <PageHeader kicker={t("kicker", { brand: brand.name })} title={t("title", { month })}>
        <Button onClick={copyLink}>{t("copyLink")}</Button>
        <Button variant="primary" onClick={() => window.print()}>{t("exportPdf")}</Button>
      </PageHeader>
      <p className="m-0 text-xs text-muted" aria-live="polite">{status}</p>

      <div className="flex flex-wrap items-start gap-5">
        <Reveal index={0} as="section" label={t("sectionsTitle")} className="flex min-w-0 flex-[1_1_220px] flex-col gap-1 rounded-r border border-line bg-s1 p-4 text-[13px]" >
          <h2 className="m-0 mb-1 text-base">{t("sectionsTitle")}</h2>
          {SECTIONS.map((s) => (
            <label key={s} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="checkbox" checked={on[s]} onChange={(e) => setOn({ ...on, [s]: e.target.checked })} className="size-[18px] accent-[var(--bd-accent)]" />
              {t(`sections.${s}`)}
            </label>
          ))}
          <dl className="m-0 mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 border-t border-line pt-3">
            <dt className="text-muted">{t("look")}</dt><dd className="m-0 text-right">{t("lookValue", { brand: brand.name })}</dd>
            <dt className="text-muted">{t("send")}</dt><dd className="m-0 text-right">{t("sendValue")}</dd>
            <dt className="text-muted">{t("to")}</dt><dd className="m-0 text-right">{t("toValue")}</dd>
          </dl>
        </Reveal>

        <Reveal index={1} as="section" label={t("preview")} minH={420} className="flex min-w-0 flex-[2_1_460px]">
          <div style={style} className="flex w-full flex-col gap-4 rounded-r border border-line bg-bg p-7 text-ink [font-family:var(--bd-body)]">
            <span className="text-[11px] tracking-[0.3em] text-muted uppercase">{t("previewKicker", { month })}</span>
            {on.summary ? <><span className="font-display text-[34px] leading-tight [font-family:var(--bd-display)]">{t("sampleHeadline")}</span>
              <p className="m-0 text-[13px] leading-relaxed text-muted">{t("sampleSummary")}</p></> : null}
            {on.results ? (
              <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-3">
                {kpis.map((k) => (
                  <div key={k.id} className="rounded-rs border border-line p-3">
                    <span className="text-[11px] text-muted">{t(`kpi.${k.id}`)}</span><br />
                    <span className="font-display text-3xl [font-family:var(--bd-display)]">{k.value}</span><br />
                    <span className="text-[11px] text-accent">{k.delta}</span>
                  </div>
                ))}
              </div>
            ) : null}
            {on.top ? <ol className="m-0 flex flex-col gap-1 pl-5 text-[13px]">{INSIGHTS.top.map((p) => <li key={p.title}>{p.title} · <span className="text-muted">{p.reach}</span></li>)}</ol> : null}
            {on.allPosts ? <p className="m-0 text-[13px] text-muted">{t("allPostsNote", { count: published.length })}</p> : null}
            {on.plan ? <p className="m-0 text-[13px]">{t("planNote")}</p> : null}
            <span className="text-[11px] text-muted">{t("footer", { brand: brand.name })}</span>
          </div>
        </Reveal>
      </div>

      {on.competitors ? (
        <Reveal index={2} as="section" label={t("benchTitle")} minH={240} className="flex flex-col gap-2.5 rounded-r border border-line bg-s1 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="m-0 text-base">{t("benchTitle")}</h2>
            <Button onClick={() => setStatus(t("editNote"))}>{t("editCompetitors")}</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-[13px]">
              <caption className="sr-only">{t("benchTitle")}</caption>
              <thead><tr className="text-left text-muted">
                {(["account", "growth", "perWeek", "engagement", "format"] as const).map((h) => <th key={h} scope="col" className="py-2 font-medium">{t(`cols.${h}`)}</th>)}
              </tr></thead>
              <tbody>
                {COMPETITORS.map((c) => (
                  <tr key={c.id} className={cx("border-t border-line", c.id === "self" && "font-semibold")}>
                    <th scope="row" className="py-2.5 text-left font-[inherit]">{c.id === "self" ? brand.name : c.name}</th>
                    <td className={c.growth >= 0 ? "text-ok" : "text-danger"}>{c.growth > 0 ? "+" : ""}{c.growth}%</td>
                    <td>{f.number(c.perWeek)}</td>
                    <td>{f.number(c.engagement / 100, { style: "percent", maximumFractionDigits: 1 })}</td>
                    <td>{t(`formats.${c.format}`)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="m-0 text-xs text-muted">{t("benchNote")}</p>
        </Reveal>
      ) : null}
    </>
  );
}
