"use client";
import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { PLAN, type Network } from "@brandcd/domain";
import { useCurrentBrand } from "@/lib/providers";
import { useAi } from "@/lib/ai-client";
import { Button, Card, Input, LinkButton, PageHeader, Pill, cx } from "@/components/ui";

const BAR = ["bg-accent", "bg-ink", "bg-muted", "bg-line border border-line"];
const TEXT = ["text-accent", "text-ink", "text-ink", "text-muted"];
type Campaign = { id: string; title?: string; startWeek: number; endWeek: number };
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number.isFinite(n) ? n : 0)));

export function PlanScreen() {
  const t = useTranslations("plan");
  const f = useFormatter();
  const brand = useCurrentBrand();
  const [shares, setShares] = useState(() => PLAN.topics.map((x) => x.share));
  const [draft, setDraft] = useState(shares);
  const [editing, setEditing] = useState(false);
  const [rhythm, setRhythm] = useState(() => PLAN.rhythm.map((r) => r.perWeek));
  const [campaigns, setCampaigns] = useState<Campaign[]>(() => PLAN.campaigns.map((c) => ({ id: c.id, startWeek: c.startWeek, endWeek: c.endWeek })));
  const [status, setStatus] = useState("");
  const ai = useAi();
  const [busy, setBusy] = useState(false);
  const [generated, setGenerated] = useState<{ items: { week: number; topic: string; kind: string; network: string; title: string; blocked: boolean }[]; deviation: number; withinTolerance: boolean } | null>(null);
  if (!brand) return null;

  const shown = editing ? draft : shares;
  const total = draft.reduce((a, b) => a + b, 0);
  const month = f.dateTime(new Date(`${PLAN.month}-15T12:00:00`), { month: "long", year: "numeric" });
  const monthTitle = month.charAt(0).toUpperCase() + month.slice(1);
  const setDraftAt = (i: number, v: number) => setDraft(draft.map((x, j) => (j === i ? clamp(v, 0, 100) : x)));
  const weekLabel = (i: number) => f.dateTime(new Date(2027, 0, 4 + 7 * i, 12), { month: "short", day: "numeric" });
  const fillMonth = async () => {
    setBusy(true); setStatus(t("filling"));
    const r = await ai.call<NonNullable<typeof generated>>("plan-month", { brandId: brand.id, plan: {
      goal: PLAN.goal, topics: PLAN.topics.map((x, i) => ({ id: x.id, share: shares[i] ?? x.share })),
      rhythm: PLAN.rhythm.map((x, i) => ({ network: x.network, perWeek: rhythm[i] ?? x.perWeek })),
      campaigns: campaigns.map((c) => c.title ?? "").filter(Boolean) } });
    setBusy(false);
    if (!r || !r.ok) { setStatus(r?.error === "budget-exceeded" ? t("fillBudget") : t("fillFailed")); return; }
    setGenerated(r.result); setStatus(r.result.withinTolerance ? t("filled") : t("filledOff", { points: r.result.deviation }));
  };
  const addCampaign = () => {
    const n = campaigns.length + 1;
    const start = (n - 1) % 4;
    setCampaigns([...campaigns, { id: `local-${n}`, title: t("newCampaign", { n }), startWeek: start, endWeek: Math.min(3, start + 1) }]);
    setStatus(t("campaignAdded"));
  };

  return (
    <>
      <PageHeader kicker={<>{t("kicker", { brand: brand.name })}{brand.id !== "legality" && <Pill className="ml-2 align-middle normal-case tracking-normal">{t("sample")}</Pill>}</>} title={monthTitle}>
        <Button onClick={() => { setDraft(shares); setEditing(!editing); setStatus(""); }} aria-pressed={editing}>{t("editTopics")}</Button>
        {ai.live
          ? <Button variant="primary" onClick={fillMonth} disabled={busy}>{t("fill")}</Button>
          : <LinkButton href={`/b/${brand.id}/ideas`} variant="primary" className="text-on!">{t("fill")}</LinkButton>}
      </PageHeader>

      {generated && (
        <section aria-label={t("generatedTitle")} className="flex flex-col gap-3">
          <h2 className="m-0 text-base">{t("generatedTitle")}</h2>
          {[0, 1, 2, 3].map((w) => (
            <Card key={w} className="flex flex-col gap-1.5">
              <strong className="text-sm">{t("generatedWeek", { date: weekLabel(w) })}</strong>
              <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
                {generated.items.filter((i) => i.week === w).map((i, k) => (
                  <li key={k} className="flex flex-wrap items-center gap-2"><Pill>{i.kind}</Pill><span className="text-muted">{i.network}</span><span>{i.title}</span>{i.blocked && <Pill tone="danger">{t("generatedFix")}</Pill>}</li>
                ))}
              </ul>
            </Card>
          ))}
        </section>
      )}

      <section aria-label={t("topicsLabel")} className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2"><h2 className="m-0 text-base">{t("topicsTitle")}</h2><span className="text-xs text-muted">{t("topicsSub")}</span></div>
        <div role="img" aria-label={`${t("topicsBar")}: ${PLAN.topics.map((x, i) => `${t(`topics.${x.id}.name`)} ${shown[i]}%`).join(", ")}`} className="flex h-2.5 gap-[3px] overflow-hidden rounded-full">
          {shown.map((s, i) => <span key={PLAN.topics[i]?.id ?? i} style={{ flex: s }} className={BAR[i]} />)}
        </div>
        <div className="flex flex-wrap gap-3.5">
          {PLAN.topics.map((x, i) => {
            const name = t(`topics.${x.id}.name`);
            return (
              <Card key={x.id} className="flex flex-[1_1_220px] flex-col gap-1.5">
                <span className="flex items-center justify-between gap-2"><strong>{name}</strong><span className={cx("font-bold", TEXT[i])}>{shown[i]}%</span></span>
                <span className="text-[13px] text-muted">{t(`topics.${x.id}.desc`)}</span>
                {editing && (
                  <span className="mt-1 flex items-center gap-2">
                    <input type="range" min={0} max={100} value={draft[i]} onChange={(e) => setDraftAt(i, Number(e.target.value))} aria-label={t("slider", { topic: name })} className="min-h-11 flex-1 accent-[var(--bd-accent)]" />
                    <Input type="number" min={0} max={100} value={draft[i]} onChange={(e) => setDraftAt(i, Number(e.target.value))} aria-label={t("input", { topic: name })} className="w-20! flex-none" />
                  </span>
                )}
              </Card>
            );
          })}
        </div>
        {editing && (
          <div className="flex flex-wrap items-center gap-3">
            <strong className={total === 100 ? "text-ok" : "text-danger"}>{t("total", { total })}</strong>
            <span role="status" aria-live="polite" className="text-xs text-muted">{total === 100 ? t("totalOk") : t("totalBad", { total })}</span>
            <Button variant="primary" disabled={total !== 100} onClick={() => { setShares(draft); setEditing(false); setStatus(t("saved")); }}>{t("save")}</Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>{t("cancel")}</Button>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-stretch gap-5">
        <Card as="section" aria-label={t("rhythmLabel")} className="flex min-w-0 flex-[1_1_360px] flex-col gap-2.5 p-[18px]">
          <h2 className="m-0 text-base">{t("rhythmTitle")}</h2>
          <table className="w-full border-collapse text-[13px]">
            <thead><tr className="text-left text-muted"><th scope="col" className="py-2 font-medium">{t("network")}</th><th scope="col" className="py-2 font-medium">{t("perWeek")}</th><th scope="col" className="py-2 font-medium">{t("mix")}</th></tr></thead>
            <tbody>
              {PLAN.rhythm.map((r, i) => {
                const name = t(`networks.${r.network as Network}`);
                return (
                  <tr key={r.network} className="border-t border-line">
                    <th scope="row" className="py-1.5 text-left font-normal">{name}</th>
                    <td className="py-1.5"><Input type="number" min={0} max={21} value={rhythm[i]} aria-label={t("perWeekFor", { network: name })} onChange={(e) => setRhythm(rhythm.map((x, j) => (j === i ? clamp(Number(e.target.value), 0, 21) : x)))} className="w-[72px]!" /></td>
                    <td className="py-1.5 text-muted">{t(`mixes.${r.network as Network}`)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <span className="text-[13px] text-muted">{t("camera")}</span>
        </Card>

        <Card as="section" aria-label={t("campaignsLabel")} className="flex min-w-0 flex-[2_1_520px] flex-col gap-3 p-[18px]">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="m-0 text-base">{t("campaignsTitle")}</h2><span className="text-xs text-muted">{t("goal", { count: PLAN.goal })}</span></div>
          <div className="grid grid-cols-4 border-b border-line pb-1.5 text-xs text-muted">{[0, 1, 2, 3].map((i) => <span key={i}>{weekLabel(i)}</span>)}</div>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {campaigns.map((c, i) => (
              <li key={c.id} className="relative h-11">
                <span style={{ left: `${c.startWeek * 25}%`, width: `${(c.endWeek - c.startWeek + 1) * 25}%` }}
                  className={cx("absolute inset-y-0 flex items-center overflow-hidden whitespace-nowrap rounded-rs border px-3 text-[13px] font-semibold", i === 0 ? "border-accent bg-soft" : "border-line bg-s2")}>
                  {c.title ?? t(`campaigns.${c.id as "pensionado"}`)}
                </span>
              </li>
            ))}
          </ul>
          <Button variant="ghost" onClick={addCampaign} className="self-start border-dashed !border-line">{t("addCampaign")}</Button>
        </Card>
      </div>
      <p role="status" aria-live="polite" className="m-0 text-xs text-muted empty:hidden">{status}</p>
    </>
  );
}
