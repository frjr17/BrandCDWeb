"use client";
import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { INSIGHTS } from "@brandcd/domain";
import { useCurrentBrand, useData, useRepo } from "@/lib/providers";
import { Button, Card, Kicker, LinkButton, PageHeader, cx } from "@/components/ui";

type Range = 7 | 30 | 90;
const RANGES: Range[] = [7, 30, 90];
const VOL: Record<Range, number> = { 7: 0.25, 30: 1, 90: 2.7 }; // volume factor
const RATE: Record<Range, number> = { 7: 0.94, 30: 1, 90: 1.04 }; // rate factor
const parseCompact = (s: string) => (s.toLowerCase().endsWith("k") ? parseFloat(s) * 1000 : parseFloat(s));
const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

export function InsightsScreen() {
  const t = useTranslations("insights");
  const tn = useTranslations("shell");
  const f = useFormatter();
  const repo = useRepo();
  const { brands } = useData();
  const brand = useCurrentBrand() ?? brands[0]!;
  const [range, setRange] = useState<Range>(30);
  const [status, setStatus] = useState("");
  const [ideasAdded, setIdeasAdded] = useState(false);

  const compact = (n: number) => f.number(n, { notation: "compact", maximumFractionDigits: 1 });
  const pct = (n: number) => f.number(n / 100, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const vol = VOL[range];
  const kpis = INSIGHTS.kpis.map((k) => {
    const raw = parseCompact(k.value);
    const value = k.id === "engagement" ? pct(raw * RATE[range]) : k.id === "reach" ? compact(raw * vol) : f.number(Math.round(raw * vol));
    const lead = k.delta.match(/^[+-][\d.]+(%| pts)?/)?.[0];
    const delta = k.id === "consults" || !lead ? t("kpi.note.consults") : t("kpi.vsPrev", { delta: lead, days: range });
    return { id: k.id, value, delta, good: k.id !== "consults" };
  });
  const weekly = INSIGHTS.weekly.map((w) => ({ ...w, value: Math.round(w.reach * vol) }));
  const max = Math.max(...weekly.map((w) => w.value));
  const peakIdx = weekly.findIndex((w) => w.value === max);
  const networks = INSIGHTS.networks.map((n) => ({ ...n, reachN: Math.round(parseCompact(n.reach) * vol), engN: parseFloat(n.eng) * RATE[range] }));
  const top = INSIGHTS.top.map((p) => {
    const m = p.second.match(/^(\d+)\s+(\w+)$/);
    const kind = m?.[2] === "replies" ? "replies" : "saves";
    return { ...p, reachN: Math.round(parseCompact(p.reach) * vol), secN: Math.round(parseInt(m?.[1] ?? "0", 10) * vol), kind };
  });

  const exportCsv = () => {
    const rows: (string | number)[][] = [[t("csv.section"), t("csv.label"), t("csv.value"), t("csv.detail")], [t("csv.range"), `${range} d`, "", ""]];
    kpis.forEach((k) => rows.push([t("csv.kpi"), t(`kpi.label.${k.id}`), k.value, k.delta]));
    weekly.forEach((w) => rows.push([t("csv.weekly"), w.label, w.value, ""]));
    networks.forEach((n) => rows.push([t("csv.network"), tn(`networks.${n.network}`), n.reachN, pct(n.engN)]));
    top.forEach((p) => rows.push([t("csv.top"), p.title, p.reachN, `${p.secN} ${p.kind}`]));
    const blob = new Blob(["﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const file = `${brand.id}-insights-${range}d.csv`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = file; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(t("exported", { file }));
  };
  const addIdeas = () => {
    (t.raw(`ideas.${brand.contentLanguage}`) as string[]).forEach((title) => repo.addIdea(brand.id, title, "ai-insights"));
    setIdeasAdded(true);
  };

  return (
    <>
      <PageHeader kicker={t("kicker", { brand: brand.name, sample: tn("common.sampleData") })} title={t("title", { days: range })}>
        <div role="group" aria-label={t("range.label")} className="flex gap-1 rounded-rs border border-line bg-s1 p-[3px]">
          {RANGES.map((r) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}
              className={cx("min-h-11 min-w-11 cursor-pointer rounded-rs border-0 px-3 font-[inherit] text-[13px]", range === r ? "bg-line font-semibold text-ink" : "bg-transparent text-muted")}>{t(`range.${r}`)}</button>
          ))}
        </div>
        <Button onClick={exportCsv}>{t("export")}</Button>
        <Button onClick={() => window.print()}>{t("exportPdf")}</Button>
        <LinkButton href={`/b/${brand.id}/reports`}>{t("toReports")}</LinkButton>
      </PageHeader>
      <p className="m-0 -mt-3 text-xs text-muted">{t("compared", { days: range })}</p>
      <p aria-live="polite" className="m-0 -mt-3 text-sm text-ok empty:hidden">{status}</p>

      <section aria-label={t("stats")} className="flex flex-wrap gap-3.5">
        {kpis.map((k) => (
          <Card key={k.id} className="flex flex-[1_1_200px] flex-col gap-1">
            <span className="text-[13px] text-muted">{t(`kpi.label.${k.id}`)}</span>
            <span className="font-display font-[family-name:var(--bd-display)] text-[40px] leading-[1.1]">{k.value}</span>
            <span className={cx("text-xs", k.good ? "text-ok" : "text-muted")}>{k.delta}</span>
          </Card>
        ))}
      </section>

      <div className="flex flex-wrap items-stretch gap-5">
        <Card as="section" aria-labelledby="ins-weekly" className="flex min-w-0 flex-[2_1_480px] flex-col gap-3.5 p-[18px]">
          <div className="flex items-baseline justify-between"><h2 id="ins-weekly" className="m-0 text-base">{t("weekly.title")}</h2><span className="text-xs text-muted">{t("weekly.scope")} · {tn("common.sampleData")}</span></div>
          <div role="img" aria-label={t("weekly.alt", { first: compact(weekly[0]!.value), last: compact(weekly[weekly.length - 1]!.value), count: weekly.length, peak: weekly[peakIdx]!.label })}
            className="flex h-[200px] items-end gap-3.5 border-b border-line pb-1">
            {weekly.map((w, i) => <div key={w.label} style={{ height: `${Math.max(4, (w.value / max) * 100)}%` }} className={cx("flex-1 rounded-t", i === peakIdx ? "bg-accent" : "bg-line")} />)}
          </div>
          <div aria-hidden="true" className="flex gap-3.5 text-[11px] text-muted">
            {weekly.map((w, i) => <span key={w.label} className={cx("flex-1 text-center", i === peakIdx && "text-ink")}>{w.label}</span>)}
          </div>
          <table className="sr-only">
            <caption>{t("weekly.tableCaption")}</caption>
            <thead><tr><th scope="col">{t("weekly.week")}</th><th scope="col">{t("weekly.reach")}</th></tr></thead>
            <tbody>{weekly.map((w) => <tr key={w.label}><th scope="row">{w.label}</th><td>{f.number(w.value)}</td></tr>)}</tbody>
          </table>
          <p className="m-0 text-[13px] text-muted">{t("weekly.peak")}</p>
        </Card>

        <Card as="section" aria-labelledby="ins-net" className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 p-[18px]">
          <h2 id="ins-net" className="m-0 text-base">{t("networks.title")}</h2>
          <table className="w-full border-collapse text-[13px]">
            <thead><tr className="text-left text-muted"><th scope="col" className="py-2 font-medium">{t("networks.network")}</th><th scope="col" className="py-2 text-right font-medium">{t("networks.reach")}</th><th scope="col" className="py-2 text-right font-medium">{t("networks.eng")}</th></tr></thead>
            <tbody>
              {networks.map((n) => (
                <tr key={n.network} className="border-t border-line"><th scope="row" className="py-2.5 text-left font-normal">{tn(`networks.${n.network}`)}</th><td className="text-right">{compact(n.reachN)}</td><td className="text-right">{pct(n.engN)}</td></tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <div className="flex flex-wrap items-stretch gap-5">
        <Card as="section" aria-labelledby="ins-top" className="flex min-w-0 flex-[2_1_480px] flex-col gap-1 p-[18px]">
          <h2 id="ins-top" className="m-0 mb-2 text-base">{t("top.title")}</h2>
          {top.map((p) => (
            <div key={p.title} className="flex items-center gap-3 border-t border-line py-2.5">
              <span aria-hidden="true" className="h-12 w-9 flex-none rounded-md bg-s2" />
              <span className="min-w-0 flex-1"><span className="block font-semibold">{p.title}</span><span className="text-xs text-muted">{p.meta}</span></span>
              <span className="text-right text-[13px]">{t("top.reach", { value: compact(p.reachN) })}<br /><span className="text-muted">{t(`top.${p.kind}`, { value: f.number(p.secN) })}</span></span>
            </div>
          ))}
        </Card>

        <section aria-labelledby="ins-learn" className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 rounded-r border border-accent bg-soft p-[18px]">
          <h2 id="ins-learn" className="m-0 text-base">{t("learned.title")}</h2>
          <p className="m-0 text-[13px]">{t("learned.a")}</p>
          <p className="m-0 text-[13px]">{t("learned.b")}</p>
          <Button variant="primary" onClick={addIdeas} disabled={ideasAdded}>{t("learned.ideas")}</Button>
          <p aria-live="polite" className="m-0 text-sm text-ok">{ideasAdded ? t("learned.ideasDone") : ""}</p>
          {ideasAdded && <LinkButton href={`/b/${brand.id}/ideas`} variant="outline">{t("learned.ideasLink")}</LinkButton>}
          <LinkButton href={`/b/${brand.id}/inbox`} variant="outline">{t("learned.reply", { count: 18 })}</LinkButton>
        </section>
      </div>
      <Kicker className="sr-only">{tn("nav.insights")}</Kicker>
    </>
  );
}
