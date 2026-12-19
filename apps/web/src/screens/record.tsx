"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { cx } from "@/components/ui";

type Clip = { id: number; shot: number; secs: number; url: string };
const SHOTS = [1, 2, 3, 4] as const;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function RecordScreen() {
  const t = useTranslations("record");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const promptRef = useRef<HTMLDivElement>(null);
  const clipsRef = useRef<Clip[]>([]);
  const secsRef = useRef(0);
  const [cam, setCam] = useState<"wait" | "ok" | "denied">("wait");
  const [recording, setRecording] = useState(false);
  const [secs, setSecs] = useState(0);
  const [shot, setShot] = useState<number>(1);
  const [speed, setSpeed] = useState(45);
  const [reduced, setReduced] = useState(false);
  const [clips, setClips] = useState<Clip[]>([]);
  const canRecord = typeof window !== "undefined" && "MediaRecorder" in window;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    let dead = false;
    if (!navigator.mediaDevices?.getUserMedia) { setCam("denied"); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: true })
      .then((s) => {
        if (dead) { s.getTracks().forEach((x) => x.stop()); return; }
        streamRef.current = s;
        if (videoRef.current) videoRef.current.srcObject = s;
        setCam("ok");
      })
      .catch(() => { if (!dead) setCam("denied"); });
    return () => {
      dead = true;
      streamRef.current?.getTracks().forEach((x) => x.stop());
      clipsRef.current.forEach((c) => URL.revokeObjectURL(c.url));
    };
  }, []);

  useEffect(() => { if (cam === "ok" && videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current; }, [cam]);

  // Timer while recording.
  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => setSecs((s) => (secsRef.current = s + 1)), 1000);
    return () => window.clearInterval(id);
  }, [recording]);

  // Teleprompter auto-scroll while recording (never with reduced motion).
  useEffect(() => {
    const el = promptRef.current;
    if (!recording || reduced || !el) return;
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      el.scrollTop += ((now - last) / 1000) * (8 + speed * 0.7);
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [recording, reduced, speed]);

  const start = useCallback(() => {
    const s = streamRef.current;
    if (!s || !canRecord) return;
    chunksRef.current = [];
    const mime = ["video/webm;codecs=vp9,opus", "video/webm", "video/mp4"].find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(s, mime ? { mimeType: mime } : undefined);
    rec.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data); };
    rec.onstop = () => {
      // TODO(P4): upload the blob to Studio storage; for now clips live in memory only.
      const url = URL.createObjectURL(new Blob(chunksRef.current, { type: rec.mimeType || "video/webm" }));
      clipsRef.current = [...clipsRef.current, { id: Date.now(), shot, secs: secsRef.current, url }];
      setClips(clipsRef.current);
    };
    rec.start();
    recRef.current = rec;
    secsRef.current = 0;
    setSecs(0);
    if (promptRef.current) promptRef.current.scrollTop = 0;
    setRecording(true);
  }, [canRecord, shot]);
  const stop = () => { recRef.current?.stop(); setRecording(false); };

  const btnDisabled = cam !== "ok" || !canRecord;
  return (
    <main className="relative mx-auto h-dvh min-h-[600px] w-full max-w-[480px] overflow-hidden bg-s2 text-ink">
      <video ref={videoRef} autoPlay muted playsInline aria-label={t("camera")} className={cx("absolute inset-0 size-full -scale-x-100 object-cover", cam !== "ok" && "hidden")} />
      {cam !== "ok" && (
        <div role="img" aria-label={t("camera")} className="absolute inset-0 grid place-items-center p-8 text-center text-[13px] text-muted">
          <span>{t("camera")}<br />{cam === "denied" ? t("cameraDenied") : t("cameraWait")}</span>
        </div>
      )}

      <div className="absolute inset-x-4 top-[18px] flex items-center justify-between">
        <button type="button" aria-label={t("close")} onClick={() => window.history.back()} className="grid size-11 cursor-pointer place-items-center rounded-full border-0 bg-bg/60 text-ink">
          <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <span className="flex min-h-11 items-center rounded-full bg-bg/60 px-3 text-[13px] font-semibold">
          {recording && <span aria-label={t("recording")} className="mr-2 size-2 rounded-full bg-danger" />}{t("take", { n: shot, shot: t(`shots.${shot}`) })}
        </span>
      </div>

      <section aria-label={t("teleprompter")} className="absolute inset-x-4 top-[78px] flex flex-col gap-2 rounded-r bg-bg/75 p-4">
        <h1 className="m-0 text-[11px] font-bold tracking-[0.08em] text-muted">{t("teleprompter")}</h1>
        <div ref={promptRef} tabIndex={0} aria-label={t("teleprompter")} className={cx("h-[132px] overflow-y-auto", reduced ? "" : "[scrollbar-width:none]")}>
          <p className="m-0 text-[21px] font-semibold leading-[1.35]">{t("script")}</p>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-xs text-muted">
          <span>{t("speed")}</span>
          <input type="range" min={0} max={100} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label={t("speedLabel")} className="min-h-11 flex-1 accent-[var(--bd-accent)]" />
        </label>
        {reduced && <span className="text-xs text-muted">{t("reducedMotion")}</span>}
      </section>

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-bg/85 px-4 pb-6 pt-4">
        {clips.length > 0 && (
          <details className="text-xs">
            <summary className="flex min-h-11 cursor-pointer items-center text-muted">{t("clips", { count: clips.length })}</summary>
            <ul className="m-0 flex max-h-24 list-none flex-col overflow-y-auto p-0">
              {clips.map((c, i) => (
                <li key={c.id} className="flex min-h-11 items-center justify-between gap-2">
                  <span>{t("clipItem", { n: i + 1, shot: t(`shots.${c.shot}`), time: fmt(c.secs) })}</span>
                  <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 min-w-11 items-center justify-center text-accent">{t("view")}</a>
                </li>
              ))}
            </ul>
          </details>
        )}
        <div role="group" aria-label={t("shotList")} className="flex gap-2 overflow-x-auto text-xs">
          {SHOTS.map((n) => (
            <button key={n} type="button" aria-pressed={shot === n} disabled={recording} onClick={() => setShot(n)}
              className={cx("min-h-11 flex-none cursor-pointer rounded-full px-3 disabled:cursor-not-allowed", shot === n ? "bg-accent font-bold text-on" : "border border-line bg-transparent text-ink")}>
              {n} · {t(`shots.${n}`)}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between">
          <span aria-live="off" className="w-[88px] text-xs text-muted">{t("timer", { time: fmt(secs) })}</span>
          <button type="button" aria-label={recording ? t("stop") : t("record")} disabled={btnDisabled} onClick={recording ? stop : start}
            className="grid size-[76px] cursor-pointer place-items-center rounded-full border-4 border-ink bg-transparent disabled:cursor-not-allowed disabled:opacity-50">
            <span className={cx("bg-accent", recording ? "size-7 rounded-rs" : "size-14 rounded-full")} />
          </button>
          <span className="w-[88px] text-right text-xs text-muted">{t("uploadNote")}</span>
        </div>
        <p className="m-0 text-center text-xs text-muted">{!canRecord && cam === "ok" ? t("noRecorder") : t("uploadMock")}</p>
      </div>
    </main>
  );
}
