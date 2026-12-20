"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { TrendItem, TrendKind } from "@brandcd/domain";
import { PulseStatus } from "@/components/pulse-status";
import { useCurrentBrand, useData, useRepo } from "@/lib/providers";
import { Button, Card, Chip, Kicker, Label, LinkButton, PageHeader, cx } from "@/components/ui";

type Scope = "pa" | "latam" | "world";
const SCOPES: Scope[] = ["pa", "latam", "world"];
const SCOPE_REGIONS: Record<Scope, TrendItem["region"][]> = { pa: ["pa"], latam: ["pa", "latam"], world: ["pa", "latam", "world"] };
const TABS: (TrendKind | "all")[] = ["all", "news", "topic", "sound", "style", "format"];
const THRESHOLDS = [60, 70, 80, 90];
const sel = "min-h-11 rounded-rs border border-line bg-bg px-3 font-[inherit] text-ink";

export function PulseScreen() {
  const t = useTranslations("pulse");
  const tn = useTranslations("shell");
  const repo = useRepo();
  const { trends, ideas, brands } = useData();
  const brand = useCurrentBrand() ?? brands[0]!;
  const [scope, setScope] = useState<Scope>("world");
  const [tab, setTab] = useState<TrendKind | "all">("all");
  const [showHidden, setShowHidden] = useState(false);
  const [threshold, setThreshold] = useState(80);
  const [digest, setDigest] = useState("mon");
  const [toClient, setToClient] = useState(false);
  const [added, setAdded] = useState("");

  const inScope = useMemo(() => trends.filter((x) => SCOPE_REGIONS[scope].includes(x.region)), [trends, scope]);
  const hiddenItems = inScope.filter((x) => x.filteredFor?.includes(brand.id));
  const shown = useMemo(() => inScope.filter((x) => showHidden || !x.filteredFor?.includes(brand.id)), [inScope, showHidden, brand.id]);
  const fitOf = (x: TrendItem) => x.fit[brand.id] ?? 0;
  const list = useMemo(
    () => shown.filter((x) => tab === "all" || x.kind === tab).sort((a, b) => fitOf(b) - fitOf(a)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shown, tab, brand.id],
  );
  const [best, ...rest] = list;
  const inIdeas = (x: TrendItem) => ideas.some((i) => i.brandId === brand.id && i.title === x.title);
  const addIdea = (x: TrendItem) => { repo.addIdea(brand.id, x.title, "ai-pulse"); setAdded(t("actions.added")); };

  const IdeaAction = ({ x, big }: { x: TrendItem; big?: boolean }) => inIdeas(x)
    ? <span className={cx("inline-flex min-h-11 items-center text-[13px] font-semibold text-muted", big && "px-1")}>{t("actions.inIdeas")}</span>
    : <Button variant={big ? "primary" : "ghost"} className={big ? undefined : "self-start !px-0 text-[13px] text-ink"} onClick={() => addIdea(x)}>{t("actions.idea")}</Button>;

  const cardAction = (x: TrendItem) => x.action === "studio"
    ? <LinkButton href={`/b/${brand.id}/studio`} variant="ghost" className="self-start !px-0 text-[13px] text-ink">{t("actions.studio")}</LinkButton>
    : x.action === "carousel"
      ? <LinkButton href={`/b/${brand.id}/carousel`} variant="ghost" className="self-start !px-0 text-[13px] text-ink">{t("actions.carousel")}</LinkButton>
      : <IdeaAction x={x} />;

  return (
    <>
      <PageHeader kicker={t("kicker", { brand: brand.name, updated: t("updated"), sample: tn("common.sampleData") })} title={t("title")}>
        <div role="group" aria-label={t("scope.label")} className="flex gap-1 rounded-rs border border-line bg-s1 p-[3px]">
          {SCOPES.map((s) => (
            <button key={s} type="button" aria-pressed={scope === s} onClick={() => setScope(s)}
              className={cx("min-h-11 cursor-pointer rounded-rs border-0 px-3 font-[inherit] text-[13px]", scope === s ? "bg-line font-semibold text-ink" : "bg-transparent text-muted")}>{t(`scope.${s}`)}</button>
          ))}
        </div>
      </PageHeader>
      <PulseStatus />

      <div role="group" aria-label={t("tabs.label")} className="flex flex-wrap gap-1.5">
        {TABS.map((k) => (
          <Chip key={k} active={tab === k} onClick={() => setTab(k)}>{t(`tabs.${k}`, { count: shown.length })}</Chip>
        ))}
      </div>
      <p aria-live="polite" className="m-0 -mt-3 text-sm text-ok">{added}</p>

      <div className="flex flex-wrap items-start gap-6">
        <section aria-label={t("list")} className="flex min-w-0 flex-[3_1_640px] flex-col gap-4">
          {!best && <p className="m-0 text-sm text-muted">{t("empty")}</p>}
          {best && (
            <article className="flex flex-wrap gap-5 rounded-r border border-accent bg-soft p-5">
              <div className="flex flex-[1_1_360px] flex-col gap-2">
                <span className="text-xs font-bold tracking-[0.06em] text-accent">{t("best")} · {t(`kind.${best.kind}`).toUpperCase()} · {t(`region.${best.region}`).toUpperCase()}</span>
                <h2 className="m-0 text-[22px]">{best.title}</h2>
                <p className="m-0 text-sm">{best.summary}</p>
                <p className="m-0 text-[13px] text-muted">{best.why[brand.id] ? t("why", { brand: brand.name, why: best.why[brand.id]! }) : t("noWhy", { brand: brand.name })}</p>
                <div className="mt-1 flex flex-wrap gap-2.5">
                  <IdeaAction x={best} big />
                  <LinkButton href={`/b/${brand.id}/studio`}>{t("actions.draft")}</LinkButton>
                </div>
              </div>
              <div className="flex flex-[0_1_180px] flex-col justify-center gap-2.5">
                <span className="flex items-center justify-between text-[13px]"><span className="text-muted">{t("fit")}</span><strong className="text-[22px]">{fitOf(best)}</strong></span>
                <Spark item={best} label={t("spark", { title: best.title, first: best.series[0]!, last: best.series[best.series.length - 1]!, count: best.series.length, velocity: t(`velocity.${best.velocity}`) })} />
                <span className="text-xs font-semibold text-accent">{t(`velocity.${best.velocity}`)}</span>
              </div>
            </article>
          )}
          <div className="flex flex-wrap gap-4">
            {rest.map((x) => (
              <Card as="article" key={x.id} className="flex flex-[1_1_280px] flex-col gap-2">
                <span className="flex justify-between gap-2 text-xs text-muted"><span><strong className="text-ink">{t(`kind.${x.kind}`)}</strong> · {x.source}</span><span>{t("fit")} <strong className="text-ink">{fitOf(x)}</strong></span></span>
                <h3 className="m-0 text-base">{x.title}</h3>
                <span className="text-[13px] text-muted">{x.summary}</span>
                <span className="text-xs text-muted">{x.why[brand.id] ?? t("noWhy", { brand: brand.name })}</span>
                {cardAction(x)}
              </Card>
            ))}
          </div>
        </section>

        <aside className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
          {hiddenItems.length > 0 && (
            <section aria-label={t("hidden.label")} className="flex flex-col gap-2 rounded-r border border-dashed border-line p-4">
              <span className="text-xs font-bold tracking-[0.06em] text-muted">{t("hidden.title", { brand: brand.name.toUpperCase(), count: hiddenItems.length })}</span>
              <span className="text-[13px] text-muted">{t("hidden.body")}</span>
              <Button aria-pressed={showHidden} className="self-start" onClick={() => setShowHidden((v) => !v)}>{showHidden ? t("hidden.hide") : t("hidden.show")}</Button>
            </section>
          )}
          <Card as="section" aria-labelledby="pulse-alerts" className="flex flex-col gap-3 text-[13px]">
            <h2 id="pulse-alerts" className="m-0 text-base">{t("alerts.title")}</h2>
            <div className="flex flex-col gap-1"><Label htmlFor="pulse-th">{t("alerts.threshold")}</Label>
              <select id="pulse-th" className={sel} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))}>
                {THRESHOLDS.map((n) => <option key={n} value={n}>{t("alerts.thresholdOption", { n })}</option>)}
              </select></div>
            <div className="flex flex-col gap-1"><Label htmlFor="pulse-dg">{t("alerts.digest")}</Label>
              <select id="pulse-dg" className={sel} value={digest} onChange={(e) => setDigest(e.target.value)}>
                <option value="off">{t("alerts.digestOff")}</option><option value="mon">{t("alerts.digestMon")}</option><option value="fri">{t("alerts.digestFri")}</option>
              </select></div>
            <div className="flex items-center justify-between gap-2">
              <span id="pulse-cl" className="text-muted">{t("alerts.client")}</span>
              <button type="button" role="switch" aria-checked={toClient} aria-labelledby="pulse-cl" onClick={() => setToClient((v) => !v)}
                className={cx("inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-rs border px-3 font-[inherit] font-semibold", toClient ? "border-accent bg-soft text-ink" : "border-line text-muted")}>{toClient ? t("alerts.on") : t("alerts.off")}</button>
            </div>
          </Card>
          <Card as="section" aria-labelledby="pulse-src" className="flex flex-col gap-2 text-[13px]">
            <h2 id="pulse-src" className="m-0 text-base">{t("sources.title")}</h2>
            <span className="text-muted">{t("sources.body")}</span>
            <LinkButton href={`/b/${brand.id}/brand-kit`} variant="ghost" className="self-start !px-0 text-ink">{t("sources.edit")}</LinkButton>
          </Card>
        </aside>
      </div>
      <Kicker className="sr-only">{tn("nav.pulse")}</Kicker>
    </>
  );
}

function Spark({ item, label }: { item: TrendItem; label: string }) {
  const max = Math.max(...item.series);
  const n = item.series.length;
  return (
    <div role="img" aria-label={label} className="flex h-12 items-end gap-1">
      {item.series.map((v, i) => <span key={i} style={{ height: `${Math.max(6, (v / max) * 100)}%` }} className={cx("flex-1", i >= n - 2 ? "bg-accent" : "bg-line")} />)}
    </div>
  );
}
