"use client";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { SAVED_SETS, canPublish, checkText, detectClaims, type Network, type Post } from "@brandcd/domain";
import { useAi } from "@/lib/ai-client";
import { Button, Card, Chip, Label, Input, LinkButton, PageHeader, Textarea, cx } from "@/components/ui";
import { useCurrentBrand, useData, useRepo } from "@/lib/providers";

type Log = "live" | "processing" | "failed";
const FRAMES = ["bg-s2", "bg-line", "bg-soft", "bg-s1"] as const;
const INITIAL_LOG: Record<Network, Log> = { instagram: "live", tiktok: "processing", facebook: "failed", linkedin: "live" };

export function PublishScreen() {
  const t = useTranslations("publish");
  const tc = useTranslations("calendar");
  const f = useFormatter();
  const brand = useCurrentBrand();
  const repo = useRepo();
  const { posts } = useData();
  const wanted = useSearchParams().get("post");
  const post = useMemo(() => {
    const mine = posts.filter((p) => p.brandId === brand?.id && p.scheduledAt && p.state !== "published");
    return mine.find((p) => p.id === wanted) ?? mine.find((p) => p.kind === "reel" && p.networks.length >= 3) ?? mine[0];
  }, [posts, brand?.id, wanted]);
  const [tab, setTab] = useState<Network | null>(null);
  const [covers, setCovers] = useState<Partial<Record<Network, number>>>({});
  const [log, setLog] = useState(INITIAL_LOG);
  const [status, setStatus] = useState("");
  const ai = useAi();
  const [checking, setChecking] = useState(false);
  const [aiLabel, setAiLabel] = useState(true);
  if (!brand) return null;
  const saved = SAVED_SETS[brand.id];
  if (!post) {
    return (
      <>
        <PageHeader kicker={t("kickerEmpty", { brand: brand.name })} title={t("title")} />
        <Card className="text-sm text-muted">{t("empty")}</Card>
      </>
    );
  }

  const net = tab && post.networks.includes(tab) ? tab : (post.networks[0] ?? "instagram");
  const when = new Date(`${post.scheduledAt}:00Z`);
  const approvedOk = (post.state === "approved" || post.state === "scheduled") && canPublish({ ...post, state: "scheduled" }).ok;
  const gate = approvedOk ? undefined : canPublish({ ...post, state: "scheduled" }).reason === "edited after approval" ? t("reason.edited")
    : post.state === "approved" || post.state === "scheduled" ? t("reason.notApproved") : t("reason.state", { state: tc(`state.${post.state}`) });
  const resets = ["approved", "scheduled", "on_hold"].includes(post.state);
  const checks = [...checkText(brand, post.caption), ...detectClaims(post.caption).map((c, i) => ({ id: `c${i}`, severity: "review" as const, title: t("claim"), detail: c }))];
  const fixes = checks.filter((c) => c.severity === "fix").length;
  const reviews = checks.filter((c) => c.severity === "review").length;
  const patch = (p: Partial<Post>) => repo.patchPost(post.id, p);
  const schedule = () => {
    if (post.state === "approved") repo.setPostState(post.id, "scheduled");
    setStatus(t("scheduledMsg", { count: post.networks.length }));
  };
  /** "Ask Approver to check" (D15): brand rules and claims first; only a clean post goes to the client. */
  const askCheck = async () => {
    setChecking(true); setStatus(t("checking"));
    let blocked = fixes > 0;
    if (ai.live) {
      const r = await ai.call<{ blocked: boolean }>("brand-check", { brandId: brand.id, text: post.caption });
      if (r && r.ok) blocked = blocked || r.result.blocked;
    }
    if (blocked) { setChecking(false); setStatus(t("sendBlocked")); return; }
    if (post.state !== "needs_check") { repo.setPostState(post.id, "needs_check"); await new Promise((r) => setTimeout(r, 60)); }
    repo.setPostState(post.id, "ready_for_client");
    setChecking(false); setStatus(t("sentToApprover"));
  };
  const canAsk = ["draft", "needs_check", "changes_requested"].includes(post.state);
  const hook = post.caption.split(" ").slice(0, 7).join(" ");
  const tiktokClash = /\d+\s*años/i.test(post.caption);
  const note = (n: Network): { ok: boolean; text: string } =>
    n === "tiktok" && tiktokClash ? { ok: false, text: t("notes.tiktokWarn") } : { ok: true, text: t(`notes.${n === "instagram" ? "instagram" : n === "facebook" ? "facebook" : "ok"}`) };

  return (
    <>
      <PageHeader kicker={t("kicker", { kind: tc(`kind.${post.kind}`), time: post.durationSec ? `0:${String(post.durationSec).padStart(2, "0")}` : "-", state: tc(`state.${post.state}`) })} title={t("title")}>
        <span className="text-[13px] text-muted">{f.dateTime(when, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" })}</span>
        {canAsk && <Button variant="primary" disabled={checking} onClick={askCheck}>{t("askCheck")}</Button>}
        <Button variant="primary" disabled={!approvedOk || post.state === "scheduled"} aria-describedby="gate" onClick={schedule}>
          {post.state === "scheduled" ? t("scheduledBtn") : t("scheduleAll", { count: post.networks.length })}
        </Button>
      </PageHeader>
      <p id="gate" role="status" aria-live="polite" className={cx("m-0 text-sm", gate ? "text-warn" : "text-muted")}>
        {status || (gate ? t("blocked", { reason: gate }) : t("ready"))}
        {gate && post.state === "ready_for_client" && <> <LinkButton href={`/b/${brand.id}/calendar`} variant="ghost" className="min-h-11 underline">{t("toCalendar")}</LinkButton></>}
      </p>

      <div className="flex flex-wrap items-start gap-6">
        <section aria-label={t("previews")} className="flex min-w-0 flex-[3_1_640px] flex-wrap gap-[18px]">
          {post.networks.map((n) => {
            const nt = note(n);
            return (
              <div key={n} className="flex flex-[1_1_190px] flex-col gap-2">
                <span className="font-semibold">{t(`net.${n}`)}</span>
                <div className="relative aspect-[9/16] overflow-hidden rounded-[14px] bg-s2">
                  <div className={cx("absolute inset-0 grid place-items-center text-xs text-muted", FRAMES[covers[n] ?? 0])}>{t("coverFrame")}</div>
                  {n === "instagram" && <span className="absolute bottom-3.5 left-2.5 right-[54px] text-[11px] leading-snug">{brand.id}<span aria-hidden> · </span>{hook}… <strong>{t("more")}</strong></span>}
                  {n === "tiktok" && <>
                    <span aria-hidden className="absolute bottom-[16%] right-1.5 top-[40%] w-10 rounded-rs border-[1.5px] border-dashed border-accent" />
                    <span aria-hidden className="absolute inset-x-1.5 bottom-1.5 h-[16%] rounded-rs border-[1.5px] border-dashed border-accent" />
                  </>}
                </div>
                <span className={cx("text-xs", nt.ok ? "text-ok" : "text-danger")}>{nt.text}</span>
              </div>
            );
          })}
        </section>

        <section aria-label={t("settings")} className="flex min-w-0 flex-[2_1_340px] flex-col gap-3.5 rounded-r border border-line bg-s1 p-[18px]">
          <div role="tablist" aria-label={t("networkTabs")} className="flex gap-1 rounded-rs bg-bg p-[3px] text-[13px]">
            {post.networks.map((n) => (
              <button key={n} type="button" role="tab" id={`tab-${n}`} aria-selected={net === n} aria-controls="settings-panel" onClick={() => setTab(n)}
                className={cx("min-h-11 flex-1 cursor-pointer rounded-[6px] border-0", net === n ? "bg-line font-semibold text-ink" : "bg-transparent text-muted")}>{tc(`net.${n}`)}</button>
            ))}
          </div>
          <div role="tabpanel" id="settings-panel" aria-labelledby={`tab-${net}`} className="flex flex-col gap-3.5">
            <span className="text-[13px] text-muted">{t("cover")}</span>
            <div role="group" aria-label={t("cover")} className="flex gap-2">
              {FRAMES.map((bg, i) => (
                <button key={i} type="button" aria-label={t("frame", { n: i + 1 })} aria-pressed={(covers[net] ?? 0) === i} onClick={() => setCovers((c) => ({ ...c, [net]: i }))}
                  className={cx("aspect-[9/16] min-h-11 min-w-11 flex-1 cursor-pointer rounded-[6px] border border-line", bg, (covers[net] ?? 0) === i && "outline outline-2 outline-offset-2 outline-accent")} />
              ))}
            </div>
            <Label htmlFor="cap">{t("caption")}</Label>
            <Textarea id="cap" rows={4} className="resize-none" value={post.caption} onChange={(e) => patch({ caption: e.target.value })} aria-describedby="cap-warn" />
            <p id="cap-warn" role={resets ? "alert" : undefined} className={cx("m-0 text-xs", resets ? "text-warn" : "text-muted")}>
              {resets ? t("editWarn") : post.state === "draft" && post.editedAt ? t("resetDone") : t("captionHint")}
            </p>
            <Label htmlFor="tags">{t("hashtags")}</Label>
            <Input id="tags" value={(post.hashtags ?? []).join(" ")} onChange={(e) => patch({ hashtags: e.target.value.split(/\s+/).filter(Boolean) })} />
            {saved ? (
              <div role="group" aria-label={t("savedSets")} className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-muted">{t("savedSets")}</span>
                {saved.hashtags.map((h) => <Chip key={h.name} onClick={() => patch({ hashtags: [...new Set([...(post.hashtags ?? []), ...h.tags])] })}>{h.name}</Chip>)}
                {saved.snippets.map((sn) => <Chip key={sn.name} onClick={() => patch({ caption: `${post.caption}\n\n${sn.text}` })}>+ {sn.name}</Chip>)}
              </div>
            ) : null}
            <Label htmlFor="fc">{t("firstComment")}</Label>
            <Input id="fc" value={post.firstComment ?? ""} onChange={(e) => patch({ firstComment: e.target.value })} />
            <Label htmlFor="alt">{t("altText")}</Label>
            <Input id="alt" value={post.altText ?? ""} onChange={(e) => patch({ altText: e.target.value })} />
            <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-[13px]">
              <span>{t("aiLabel")}<br /><span className="text-xs text-muted">{t("aiLabelHint")}</span></span>
              <input type="checkbox" role="switch" checked={aiLabel} onChange={(e) => setAiLabel(e.target.checked)} className="size-5 accent-[var(--bd-accent)]" />
            </label>
            <div className="flex flex-col gap-1 text-[13px]">
              <span className="text-muted">{t("trackedLink")}</span>
              <code className="break-all rounded-rs bg-bg px-2 py-1.5 text-xs">{`?utm_source=${net}&utm_medium=social&utm_campaign=${post.id}`}</code>
            </div>
            <div className="flex flex-col gap-1.5 text-[13px]">
              <div className="flex justify-between gap-2.5">
                <span className="text-muted">{t("rules")}</span>
                <span className={fixes ? "text-danger" : reviews ? "text-warn" : "text-ok"} aria-live="polite">{fixes ? t("rulesFix", { count: fixes }) : reviews ? t("rulesReview", { count: reviews }) : t("rulesOk")}</span>
              </div>
              <ul className="m-0 flex list-none flex-col gap-1 p-0 text-xs">
                {checks.map((c) => <li key={c.id} className={c.severity === "ok" ? "text-ok" : c.severity === "fix" ? "text-danger" : "text-warn"}>{c.title}</li>)}
              </ul>
            </div>
          </div>
        </section>
      </div>

      <section aria-labelledby="log-h" className="flex flex-col gap-1.5 rounded-r border border-line bg-s1 px-[18px] py-4 text-[13px]">
        <h2 id="log-h" className="m-0 mb-1.5 text-base">{t("log")}</h2>
        {post.networks.map((n) => (
          <div key={n} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line py-2">
            <span className="w-[120px]">{tc(`net.${n}`)}</span>
            <span className={cx("min-w-0 flex-1", log[n] === "live" ? "text-ok" : log[n] === "failed" ? "text-danger" : "text-muted")} aria-live="polite">
              {t(`logState.${log[n]}`, { time: f.dateTime(when, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }) })}
            </span>
            {log[n] === "live" && <LinkButton href={`/b/${brand.id}/insights`} variant="ghost">{t("results")}</LinkButton>}
            {log[n] === "failed" && <Button onClick={() => { setLog((l) => ({ ...l, [n]: "live" })); setStatus(t("retried", { net: tc(`net.${n}`) })); }}>{t("retry")}</Button>}
          </div>
        ))}
      </section>
    </>
  );
}
