"use client";
import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { useData, useRepo, useTheme } from "@/lib/providers";
import { Button, Input, cx } from "@/components/ui";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, "0")}`;
type Phase = "review" | "confirmApprove" | "confirmChanges" | "approved" | "changes";

/**
 * Demo mode (auth not required): any token resolves to the first `ready_for_client` Legality post.
 * Real mode: `ApproveLive` wraps this with a repo fed by the signed approval link (see approve-live.tsx).
 * This screen must never render nav or other brands.
 */
export function ApproveScreen({ brandId = "legality" }: { brandId?: string } = {}) {
  const t = useTranslations("approve");
  const f = useFormatter();
  const repo = useRepo();
  const { dark } = useTheme();
  const { posts, brands } = useData();
  const [{ id, index, total }] = useState(() => {
    const q = posts.filter((p) => p.brandId === brandId && p.state === "ready_for_client");
    return { id: q[0]?.id, index: 1, total: q.length };
  });
  const post = posts.find((p) => p.id === id);
  const brand = brands.find((b) => b.id === post?.brandId);
  const [phase, setPhase] = useState<Phase>("review");
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [text, setText] = useState("");
  const dur = post?.durationSec ?? 45;
  useEffect(() => {
    if (!playing) return;
    const h = setInterval(() => setTime((x) => (x + 1 >= dur ? (setPlaying(false), dur) : x + 1)), 1000);
    return () => clearInterval(h);
  }, [playing, dur]);

  const logo = <img src={`/brand/lockup-on-${dark ? "dark" : "light"}.svg`} alt="Brand CD" className="block h-[22px] w-auto" />;
  if (!post || !brand) {
    return <><div className="flex items-center justify-between">{logo}</div><h1 className="mt-6 text-xl font-semibold">{t("none")}</h1><p className="text-sm text-muted">{t("noneBody")}</p></>;
  }
  if (phase === "approved" || phase === "changes") {
    return (
      <>
        <div className="flex items-center justify-between">{logo}<span className="text-xs text-muted">{brand.name}</span></div>
        <div role="status" className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <span aria-hidden className="grid size-16 place-items-center rounded-full bg-ok text-2xl text-bg">{phase === "approved" ? "✓" : "↺"}</span>
          <h1 className="font-display m-0 font-[family-name:var(--bd-display)] text-4xl">{t(`${phase}.title`)}</h1>
          <p className="m-0 text-sm text-muted">{t(`${phase}.body`, { title: post.title })}</p>
        </div>
      </>
    );
  }

  const when = post.scheduledAt ? new Date(`${post.scheduledAt}:00Z`) : undefined;
  const send = () => { const v = text.trim(); if (!v) return; repo.addPostComment(post.id, time, v, t("by")); setText(""); };
  const finish = (to: "approved" | "changes_requested") => { repo.setPostState(post.id, to); setPhase(to === "approved" ? "approved" : "changes"); setPlaying(false); };
  const seek = (s: number) => setTime(Math.max(0, Math.min(dur, s)));
  const comments = post.comments ?? [];

  return (
    <>
      <div className="flex items-center justify-between">{logo}<span className="text-xs text-muted">{t("counter", { brand: brand.name, n: index, total })}</span></div>
      <h1 className="m-0 mt-3 text-xl font-semibold">{post.title}</h1>
      <div className="relative mt-3 h-[430px] overflow-hidden rounded-[16px] bg-s2">
        <div className="absolute inset-0 grid place-items-center text-[13px] text-muted">{t("preview")}</div>
        <button type="button" aria-label={t(playing ? "pause" : "play")} onClick={() => { if (time >= dur) setTime(0); setPlaying((p) => !p); }}
          className="absolute left-1/2 top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full border-0 bg-ink text-bg">
          <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="currentColor">{playing ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M7 4v16l13-8z" />}</svg>
        </button>
        <span className="absolute bottom-3 left-3 rounded-[6px] bg-bg px-2 py-1 text-xs">{mmss(time)} / {mmss(dur)}</span>
      </div>
      <div className="relative mt-3 h-11 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent">
        <div className="pointer-events-none absolute inset-x-0 top-[19px] h-1.5 rounded-[3px] bg-line">
          <span className="absolute inset-y-0 left-0 rounded-[3px] bg-accent" style={{ width: `${(time / dur) * 100}%` }} />
          {comments.map((c, i) => <span key={i} title={t("markerAt", { time: mmss(c.atSec) })} className="absolute -top-1 h-3.5 w-1 rounded-sm bg-ink" style={{ left: `${(c.atSec / dur) * 100}%` }} />)}
        </div>
        <input type="range" min={0} max={dur} step={1} value={time} aria-label={t("scrub")} aria-valuetext={`${mmss(time)} / ${mmss(dur)}`}
          onChange={(e) => seek(Number(e.target.value))} className="absolute inset-0 m-0 h-11 w-full cursor-pointer opacity-0" />
      </div>
      <p className="m-0 mt-1 text-[13px] text-muted">{post.caption}</p>
      <span className="mt-1 text-[13px]">
        {when ? `${f.dateTime(when, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })} · ${f.dateTime(when, { hour: "numeric", minute: "2-digit", timeZone: "UTC" })} · ` : ""}{post.networks.map((n) => t(`net.${n}`)).join(", ")}
      </span>
      {comments.length > 0 && (
        <ul aria-label={t("comments")} className="m-0 mt-2 flex list-none flex-col gap-1 p-0 text-[13px]">
          {comments.map((c, i) => (
            <li key={i}><button type="button" onClick={() => seek(c.atSec)} className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-rs border border-line bg-s1 px-3 text-left text-ink">
              <span className="font-semibold text-accent">{mmss(c.atSec)}</span><span className="min-w-0 flex-1">{c.text}</span></button></li>
          ))}
        </ul>
      )}
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <label htmlFor="c" className="sr-only">{t("commentLabel", { time: mmss(time) })}</label>
        <Input id="c" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("commentPlaceholder", { time: mmss(time) })} className="min-w-0 flex-1" />
        <Button type="submit" disabled={!text.trim()} className="px-3.5">{t("send")}</Button>
      </form>
      <div className="mt-auto pt-4">
        {phase === "review" ? (
          <div className="flex gap-2.5">
            <button type="button" onClick={() => setPhase("confirmChanges")} className="h-[52px] min-h-11 flex-1 cursor-pointer rounded-r border border-line bg-transparent font-semibold text-ink">{t("requestChanges")}</button>
            <button type="button" onClick={() => setPhase("confirmApprove")} className="h-[52px] min-h-11 flex-1 cursor-pointer rounded-r border-0 bg-accent font-bold text-on">{t("approve")}</button>
          </div>
        ) : (
          <div role="alertdialog" aria-labelledby="cf" className="flex flex-col gap-3 rounded-r border border-line bg-s1 p-4">
            <p id="cf" className="m-0 text-sm">{t(phase === "confirmApprove" ? "confirmApprove" : "confirmChanges")}</p>
            <div className="flex gap-2.5">
              <button type="button" onClick={() => setPhase("review")} className="h-[52px] flex-1 cursor-pointer rounded-r border border-line bg-transparent font-semibold text-ink">{t("back")}</button>
              <button type="button" autoFocus onClick={() => finish(phase === "confirmApprove" ? "approved" : "changes_requested")}
                className={cx("h-[52px] flex-1 cursor-pointer rounded-r border-0 font-bold", phase === "confirmApprove" ? "bg-accent text-on" : "bg-ink text-bg")}>{t("confirm")}</button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
