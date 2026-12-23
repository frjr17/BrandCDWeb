"use client";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { STUDIO } from "@brandcd/domain";
import { DesktopRender } from "@/components/desktop-render";
import { StudioJob } from "@/components/studio-job";
import { useStudioCloud } from "@/lib/studio-cloud";
import { useBoldMotion, useCurrentBrand } from "@/lib/providers";
import { ASPECT_RATIO, clampTime, formatClock, itemPercent, itemsOf, seekFromClick, timelineToEdl, type Aspect } from "@/lib/edl";
import { Button, Card, Chip, Input, Label, LinkButton, PageHeader, Textarea, cx } from "@/components/ui";

const DURATION = STUDIO.timeline.duration;
const ASPECTS: Aspect[] = ["9:16", "4:5", "1:1"];
const FRAME_WIDTH: Record<Aspect, number> = { "9:16": 290, "4:5": 380, "1:1": 400 };
const PRESETS = [{ k: "clean", pacing: 62 }, { k: "fast", pacing: 85 }, { k: "doc", pacing: 40 }] as const;
const STEPS = ["transcribed", "silences", "broll", "outro"] as const;
const TRACKS = ["calmPiano", "softStrings", "lightPulse"] as const;
const TICKS = [0, 10, 20, 30, 45];
type Tab = "footage" | "brand" | "music" | "transcript";
const TRANSITIONS = ["slash", "cut", "zoom", "whip", "fade"] as const;
type Snap = { preset: (typeof PRESETS)[number]["k"]; pacing: number; aspect: Aspect; track: (typeof TRACKS)[number]; transition: (typeof TRANSITIONS)[number] };

export function StudioScreen() {
  const cloud = useStudioCloud(useParams<{ brand?: string }>()?.brand ?? "legality");
  const [clipId, setClipId] = useState<string>();
  const [liveMsg, setLiveMsg] = useState("");
  const t = useTranslations("studio");
  const params = useParams<{ brand?: string }>();
  const brand = useCurrentBrand();
  const brandId = params?.brand ?? "legality";
  const [tab, setTab] = useState<Tab>("footage");
  const [files, setFiles] = useState<string[]>([]);
  const [track, setTrack] = useState<(typeof TRACKS)[number]>("calmPiano");
  const [aspect, setAspect] = useState<Aspect>("9:16");
  const [now, setNow] = useState(12);
  const [playing, setPlaying] = useState(false);
  const nowRef = useRef(12);
  const [preset, setPreset] = useState<(typeof PRESETS)[number]["k"]>("clean");
  const [pacing, setPacing] = useState(62);
  const [transition, setTransition] = useState<Snap["transition"]>("slash");
  const [cut, setCut] = useState<"ai" | "raw">("ai");
  const bold = useBoldMotion();
  // Undo/redo over the edit settings: each change records a snapshot; undo and redo restore one.
  const [hist, setHist] = useState<{ list: Snap[]; pos: number }>({ list: [{ preset: "clean", pacing: 62, aspect: "9:16", track: "calmPiano", transition: "slash" }], pos: 0 });
  const restore = (s: Snap) => { setPreset(s.preset); setPacing(s.pacing); setAspect(s.aspect); setTrack(s.track); setTransition(s.transition); };
  const change = (patch: Partial<Snap>) => {
    const { list, pos } = hist;
    const top = list[pos]!;
    const next = { ...top, ...patch };
    // dragging the pacing slider replaces its own last step instead of adding one per tick
    const prev = list[pos - 1];
    const onlyPacing = Object.keys(patch).length === 1 && "pacing" in patch && !!prev && prev.pacing !== top.pacing
      && JSON.stringify({ ...prev, pacing: 0 }) === JSON.stringify({ ...top, pacing: 0 });
    const nextList = [...list.slice(0, onlyPacing ? pos : pos + 1), next].slice(-50);
    setHist({ list: nextList, pos: nextList.length - 1 });
    restore(next);
  };
  const canUndo = hist.pos > 0;
  const canRedo = hist.pos < hist.list.length - 1;
  const undo = () => { if (canUndo) { restore(hist.list[hist.pos - 1]!); setHist({ ...hist, pos: hist.pos - 1 }); } };
  const redo = () => { if (canRedo) { restore(hist.list[hist.pos + 1]!); setHist({ ...hist, pos: hist.pos + 1 }); } };
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z" || el?.closest("input[type=text], textarea, [contenteditable]")) return;
      e.preventDefault();
      const to = hist.pos + (e.shiftKey ? 1 : -1);
      const snap = hist.list[to];
      if (!snap) return;
      setPreset(snap.preset); setPacing(snap.pacing); setAspect(snap.aspect); setTrack(snap.track); setTransition(snap.transition);
      setHist({ ...hist, pos: to });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hist]);
  const [ask, setAsk] = useState(() => t("ai.askDefault"));
  const [job, setJob] = useState<{ status: "idle" | "working" | "done"; step: number }>({ status: "idle", step: 0 });

  const edl = useMemo(() => timelineToEdl(STUDIO.timeline, aspect), [aspect]);

  const seek = (s: number) => { const v = clampTime(s, DURATION); nowRef.current = v; setNow(v); };

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const next = Math.min(DURATION, nowRef.current + 0.1);
      nowRef.current = next;
      setNow(next);
      if (next >= DURATION) setPlaying(false);
    }, 100);
    return () => window.clearInterval(id);
  }, [playing]);

  useEffect(() => {
    if (job.status !== "working") return;
    const id = window.setTimeout(() => setJob(job.step >= STEPS.length - 1 ? { status: "done", step: STEPS.length } : { status: "working", step: job.step + 1 }), 1200);
    return () => window.clearTimeout(id);
  }, [job]);

  const togglePlay = () => {
    if (!playing && nowRef.current >= DURATION) seek(0);
    setPlaying((p) => !p);
  };
  const onRulerClick = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    seek(seekFromClick(e.clientX, r.left, r.width, DURATION));
  };
  const onRulerKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (step) { e.preventDefault(); seek(nowRef.current + step); }
    else if (e.key === "Home") { e.preventDefault(); seek(0); }
    else if (e.key === "End") { e.preventDefault(); seek(DURATION); }
  };

  const videoItems = itemsOf(edl, "video");
  const segIndex = Math.max(0, videoItems.findIndex((i) => now >= i.start && now < i.end));
  const seg = now >= DURATION ? videoItems.length - 1 : segIndex;
  const labelFor = (l: string) => (l === "Hook" ? t("timeline.items.hook") : l === "Outro" ? t("timeline.items.outro") : l);
  const playheadPct = (now / DURATION) * 100;
  const working = job.status === "working";
  const barPct = job.status === "done" ? 100 : job.status === "idle" ? 0 : Math.round(((job.step + 0.5) / STEPS.length) * 100);
  const tabs: Tab[] = ["footage", "transcript", "brand", "music"];
  const settings = [
    ["captions", t("ai.captionsValue")], ["silences", t("ai.silencesValue")], ["broll", t("ai.brollValue")],
    ["music", t("ai.musicValue", { track: t(`media.tracks.${track}`) })], ["outro", t("ai.outroValue")],
  ] as const;

  return (
    <>
      <PageHeader kicker={t("kicker")} title={t("title")}>
        <span className="text-[13px] text-muted">{t("saved")}</span>
        <Button aria-label={t("undo")} title={t("undoKeys")} disabled={!canUndo} onClick={undo} className="min-w-11 px-0">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></svg>
        </Button>
        <Button aria-label={t("redo")} title={t("redoKeys")} disabled={!canRedo} onClick={redo} className="min-w-11 px-0">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m15 14 5-5-5-5" /><path d="M20 9H9a5 5 0 0 0 0 10h3" /></svg>
        </Button>
        <LinkButton href={`/b/${brandId}/publish`}>{t("previewNetworks")}</LinkButton>
        <LinkButton href={`/b/${brandId}/calendar`} variant="primary">{t("sendApproval")}</LinkButton>
      </PageHeader>

      <div className="flex flex-wrap items-stretch gap-5">
        <Card as="section" aria-label={t("media.label")} className="flex min-w-0 flex-[1_1_220px] flex-col gap-3">
          <div role="tablist" aria-label={t("media.tabs")} className="flex gap-1 rounded-rs bg-bg p-[3px] text-[13px]">
            {tabs.map((k) => (
              <button key={k} type="button" role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls="media-panel" onClick={() => setTab(k)}
                className={cx("min-h-11 flex-1 rounded-rs px-2", tab === k ? "bg-line font-semibold text-ink" : "text-muted")}>{t(`media.${k}`)}</button>
            ))}
          </div>
          <div id="media-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex flex-col gap-3">
            {tab === "footage" && cloud.live && (cloud.clips.length === 0 ? <p className="m-0 text-sm text-muted">{t("live.noClips")}</p> : cloud.clips.map((c) => (
              <button key={c.id} type="button" aria-pressed={(clipId ?? cloud.clips[0]?.id) === c.id} onClick={() => setClipId(c.id)}
                className={cx("flex min-h-11 items-center gap-2.5 rounded-rs border px-3 py-2 text-left", (clipId ?? cloud.clips[0]?.id) === c.id ? "border-accent bg-soft" : "border-line")}>
                <span className="flex min-w-0 flex-col"><span className="break-all font-semibold">{c.name}</span><span className="text-xs text-muted">{(c.size / 1_000_000).toFixed(1)} MB</span></span>
              </button>
            )))}
            {tab === "footage" && !cloud.live && STUDIO.footage.map((c) => (
              <div key={c.id} className="flex items-center gap-2.5">
                <span className="flex h-10 w-16 flex-none items-end justify-end rounded-rs border border-line bg-s2 p-[3px] text-[10px] font-semibold">{c.dur}</span>
                <span className="flex flex-col"><span className="font-semibold">{c.name}</span><span className="text-xs text-muted">{t(`media.used.${c.id}`)}</span></span>
              </div>
            ))}
            {tab === "transcript" && (
              <ol className="m-0 flex list-none flex-col gap-1 p-0">
                {videoItems.map((it, i) => (
                  <li key={it.id}>
                    <button type="button" onClick={() => seek(it.start)} aria-current={seg === i ? "true" : undefined}
                      className={cx("flex min-h-11 w-full gap-2.5 rounded-rs px-2 py-1.5 text-left text-[13px]", seg === i ? "bg-soft" : "hover:bg-s2")}>
                      <span className="w-10 flex-none font-mono text-xs text-muted">{formatClock(it.start)}</span>
                      <span>{t.rich(`preview.segments.${i}.caption`, { hl: (c) => <strong>{c}</strong> })}</span>
                    </button>
                  </li>
                ))}
                <li className="pt-1 text-xs text-muted">{t("transcriptNote")}</li>
              </ol>
            )}
            {tab === "brand" && (
              <>
                <div className="flex items-center gap-2.5">
                  <span className="grid h-10 w-16 flex-none place-items-center rounded-rs border border-line bg-s2 text-xs font-bold text-accent">{brand?.initials ?? "LP"}</span>
                  <span className="flex flex-col"><span className="font-semibold">{t("media.brandOutro")}</span><span className="text-xs text-muted">{t("media.brandOutroNote")}</span></span>
                </div>
                {brand && brand.kit.colors.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <span className="text-xs text-muted">{t("media.brandColors")}</span>
                    <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                      {brand.kit.colors.map((c) => (
                        <li key={c.name} className="flex items-center gap-2 text-xs"><span aria-hidden="true" className="size-5 rounded-rs border border-line" style={{ background: c.hex }} />{c.name}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
            {tab === "music" && TRACKS.map((k) => (
              <button key={k} type="button" aria-pressed={track === k} onClick={() => change({ track: k })}
                className={cx("flex min-h-11 items-center justify-between gap-2 rounded-rs border px-3 py-2 text-left", track === k ? "border-accent bg-soft" : "border-line")}>
                <span className="flex flex-col"><span className="font-semibold">{t(`media.tracks.${k}`)}</span><span className="text-xs text-muted">{t("media.trackNote")}</span></span>
                {track === k && <span className="text-xs font-semibold text-accent">{t("media.selected")}</span>}
              </button>
            ))}
          </div>
          <label className="mt-auto flex min-h-11 cursor-pointer flex-col items-center justify-center gap-1 rounded-r border border-dashed border-line px-3 py-4 text-center text-muted focus-within:outline focus-within:outline-2 focus-within:outline-accent">
            {t("media.upload")}
            <input type="file" multiple accept="video/*" className="sr-only" onChange={(e) => { const picked = Array.from(e.target.files ?? []); if (cloud.live) void cloud.upload(picked); else setFiles(picked.map((f) => f.name)); e.target.value = ""; }} />
          </label>
          {cloud.uploads.length > 0 && (
            <ul aria-label={t("media.chosen")} className="m-0 flex list-none flex-col gap-1 p-0 text-xs">
              {cloud.uploads.map((u, i) => <li key={`${u.name}-${i}`} className={u.error ? "text-danger" : "text-muted"}><span className="break-all">{u.name}</span> · {u.error ? t("live.uploadFailed") : `${u.pct}%`}</li>)}
            </ul>
          )}
          <div aria-live="polite" className="text-xs text-muted">
            {files.length > 0 && (
              <>
                <span className="font-semibold text-ink">{t("media.chosenCount", { count: files.length })}</span>
                <ul aria-label={t("media.chosen")} className="m-0 mt-1 list-none p-0">{files.map((n, i) => <li key={`${n}-${i}`} className="break-all">{n}</li>)}</ul>
              </>
            )}
          </div>
        </Card>

        <section aria-label={t("preview.label")} className="flex min-w-0 flex-[1_1_330px] flex-col items-center gap-3">
          <div role="group" aria-label={t("cut.label")} className="flex gap-1.5">
            {(["ai", "raw"] as const).map((k) => <Chip key={k} active={cut === k} onClick={() => setCut(k)}>{t(`cut.${k}`)}</Chip>)}
          </div>
          <div className="relative w-full overflow-hidden rounded-r border border-line bg-s2" style={{ aspectRatio: ASPECT_RATIO[aspect], maxWidth: FRAME_WIDTH[aspect] }} data-aspect={aspect}>
            <div data-picture-slot className="absolute inset-0 grid place-items-center bg-s2 text-[13px] text-muted">{t("preview.picture")}</div>
            <div className="absolute inset-x-4 top-5 rounded-rs bg-bg/70 px-2.5 py-2 text-center text-[13px] font-semibold text-ink">{cut === "raw" ? t("cut.rawTag") : t(`preview.segments.${seg}.tag`)}</div>
            {cut === "ai" && <div className="absolute inset-x-[18px] bottom-[88px] text-center text-2xl font-bold leading-[1.15] text-ink [text-shadow:0_2px_6px_rgba(0,0,0,0.6)]">
              {t.rich(`preview.segments.${seg}.caption`, { hl: (c) => <span className="rounded bg-accent px-1.5 text-on [text-shadow:none]">{c}</span> })}
            </div>}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 text-[13px] text-muted">
            <button type="button" aria-label={playing ? t("preview.pause") : t("preview.play")} onClick={togglePlay} className="grid size-11 place-items-center rounded-full border-0 bg-ink text-bg">
              {playing ? (
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></svg>
              ) : (
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z" /></svg>
              )}
            </button>
            <span aria-hidden="true">{t("preview.time", { now: formatClock(now), total: formatClock(DURATION) })}</span>
            <div role="group" aria-label={t("preview.aspect")} className="flex gap-1">
              {ASPECTS.map((a) => (
                <button key={a} type="button" aria-pressed={aspect === a} onClick={() => change({ aspect: a })}
                  className={cx("min-h-11 min-w-11 rounded-rs px-2", aspect === a ? "bg-line text-ink" : "text-muted")}>{a}</button>
              ))}
            </div>
          </div>
        </section>

        <Card as="section" aria-label={t("ai.title")} className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5 p-[18px]">
          <h2 className="m-0 text-base">{t("ai.title")}</h2>
          <div role="group" aria-label={t("ai.presets")} className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <Chip key={p.k} active={preset === p.k} onClick={() => change({ preset: p.k, pacing: p.pacing })}>{t(`ai.preset.${p.k}`)}</Chip>
            ))}
          </div>
          <div className="flex flex-col gap-2.5 text-[13px]">
            {settings.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2"><span className="text-muted">{t(`ai.${k}`)}</span><span className="text-right">{v}</span></div>
            ))}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between gap-2"><Label htmlFor="pacing">{t("ai.pacing")}</Label><span>{t("ai.pacingValue", { value: pacing })}</span></div>
              <Input id="pacing" type="range" min={0} max={100} value={pacing} onChange={(e) => change({ pacing: Number(e.target.value) })} className="accent-[var(--bd-accent)] border-0 bg-transparent px-0" />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-[13px] text-muted">{t("transitions.label")}</span>
            <div role="group" aria-label={t("transitions.label")} className="grid grid-cols-5 gap-1.5">
              {TRANSITIONS.map((k) => (
                <button key={k} type="button" aria-pressed={transition === k} onClick={() => change({ transition: k })}
                  className={cx("flex min-h-11 flex-col items-stretch gap-1 rounded-rs border p-1 text-[11px]", transition === k ? "border-accent text-ink" : "border-line text-muted")}>
                  <span aria-hidden="true" className="relative block h-8 overflow-hidden rounded-[4px] bg-s2">
                    <span className={cx("absolute inset-0 bg-soft", bold && transition === k && `t-${k}`)} />
                    {k === "slash" && <span className={cx("absolute inset-y-0 left-0 w-1/3 bg-accent", bold && transition === k ? "t-slash-band" : "hidden")} />}
                  </span>
                  {t(`transitions.${k}`)}
                </button>
              ))}
            </div>
          </div>
          <Label htmlFor="ask" className="text-[13px]">{t("ai.askLabel")}</Label>
          <Textarea id="ask" rows={3} value={ask} onChange={(e) => setAsk(e.target.value)} className="resize-none" />
          <Button variant="primary" disabled={working || (cloud.live && cloud.job != null && ["queued", "running"].includes(cloud.job.status))}
            onClick={() => {
              if (!cloud.live) { setJob({ status: "working", step: 0 }); return; }
              const clip = cloud.clips.find((c) => c.id === (clipId ?? cloud.clips[0]?.id));
              if (!clip) { setLiveMsg(t("live.noClip")); return; }
              setLiveMsg(""); void cloud.startAutoEdit({ clip, aspect, maxSec: 45, lang: brand?.contentLanguage ?? "es" });
            }}>{working ? t("ai.recutting") : t("ai.recut")}</Button>
          {liveMsg && <p role="alert" className="m-0 text-sm text-warn">{liveMsg}</p>}
          <p className="m-0 text-xs text-muted">{t("exportNote", { width: edl.width, height: edl.height, fps: edl.fps })}</p>
          <DesktopRender edl={cloud.job?.status === "done" && cloud.job.type === "autoedit" && cloud.job.result?.edl ? cloud.job.result.edl : edl} title={brand?.name ?? "reel"} />
          {cloud.live && <StudioJob job={cloud.job} clips={cloud.clips} onRender={cloud.startRender} getUrl={cloud.url} />}
          <div aria-live="polite">
            {!cloud.live && job.status !== "idle" && (
              <div className="flex flex-col gap-3 rounded-r border border-line bg-bg p-4">
                <span className="text-[11px] font-bold tracking-[0.08em] text-muted">{t("progress.tag")}</span>
                <h3 className="m-0 text-base">{t("progress.heading", { title: t("title") })}</h3>
                <div role="progressbar" aria-label={t("progress.label")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={barPct} className="h-2 overflow-hidden rounded bg-line">
                  <span className="block h-full bg-accent transition-[width]" style={{ width: `${barPct}%` }} />
                </div>
                <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
                  {STEPS.map((s, i) => {
                    const st = i < job.step ? "done" : i === job.step && working ? "working" : "next";
                    return (
                      <li key={s} className={cx("flex justify-between gap-2", st === "next" && "text-muted")}>
                        <span>{t(`progress.steps.${s}`)}</span>
                        <span className={st === "done" ? "text-ok" : st === "working" ? "text-accent" : undefined}>{t(`progress.${st}`)}</span>
                      </li>
                    );
                  })}
                </ul>
                <span className="text-[13px] text-muted">{working ? t("progress.wait") : t("progress.finished")}</span>
              </div>
            )}
          </div>
        </Card>
      </div>

      <Card as="section" aria-label={t("timeline.label")} className="flex flex-col gap-2 px-[18px] py-4 text-xs">
        <div className="relative flex flex-col gap-2">
          <div className="pointer-events-none absolute inset-y-0 left-[92px] right-0 z-10" aria-hidden="true">
            <span className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-accent" style={{ left: `${playheadPct}%` }} />
          </div>
          <div className="ml-[92px]">
            <div role="slider" tabIndex={0} aria-label={t("timeline.seek")} aria-valuemin={0} aria-valuemax={DURATION} aria-valuenow={Math.round(now)}
              aria-valuetext={t("preview.time", { now: formatClock(now), total: formatClock(DURATION) })}
              onClick={onRulerClick} onKeyDown={onRulerKey} className="relative min-h-11 cursor-pointer border-b border-line text-muted">
              {TICKS.map((s, i) => (
                <span key={s} className={cx("pointer-events-none absolute top-0 whitespace-nowrap", i === TICKS.length - 1 ? "-translate-x-full" : i > 0 && "-translate-x-1/2")} style={{ left: `${(s / DURATION) * 100}%` }}>{formatClock(s)}</span>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            {(["video", "broll", "captions", "music"] as const).map((k) => (
              <div key={k} className="flex items-center gap-3">
                <span className="w-20 flex-none text-muted">{t(`timeline.tracks.${k}`)}</span>
                <div className={cx("relative flex-1", k === "video" ? "h-[34px]" : "h-[26px]")}>
                  {itemsOf(edl, k).map((it) => {
                    const p = itemPercent(it, DURATION);
                    const outro = it.label === "Outro";
                    return (
                      <span key={it.id} data-track={k} style={{ left: `${p.left}%`, width: `${p.width}%`, ...(k === "captions" ? { backgroundImage: "repeating-linear-gradient(90deg, var(--bd-line) 0 34px, transparent 34px 40px)" } : null) }}
                        className={cx("absolute inset-y-0 flex items-center overflow-hidden whitespace-nowrap rounded-rs px-2",
                          k === "video" && (outro ? "bg-soft text-accent" : "border border-line bg-s2"),
                          k === "broll" && "bg-line", k === "music" && "border border-line bg-s2")}>
                        {k === "video" || k === "broll" ? labelFor(it.label) : k === "music" ? t(`media.tracks.${track}`) : null}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="m-0 mt-1 text-muted">{t("timeline.edl", { width: edl.width, height: edl.height, fps: edl.fps, count: edl.items.length })}</p>
      </Card>
    </>
  );
}
