"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { EditList, Job } from "@brandcd/domain";
import { Button } from "@/components/ui";
import type { Clip } from "@/lib/studio-cloud";

/** Live progress of the latest Studio job (auto-edit or render), straight from Firestore. */
export function StudioJob({ job, clips, onRender, getUrl }: { job: Job | null; clips: Clip[]; onRender: (edl: EditList, clip: Clip) => void; getUrl: (path: string) => Promise<string> }) {
  const t = useTranslations("studio");
  const [href, setHref] = useState<{ path: string; url: string } | null>(null);
  const outPath = job?.status === "done" && job.type === "render" ? job.result?.outPath : undefined;
  useEffect(() => {
    if (!outPath) return;
    let off = false;
    getUrl(outPath).then((url) => { if (!off) setHref({ path: outPath, url }); }).catch(() => {});
    return () => { off = true; };
  }, [outPath, getUrl]);
  if (!job) return null;
  const pct = Math.round((job.progress ?? (job.status === "done" ? 1 : 0)) * 100);
  const clip = job.type === "autoedit" ? clips.find((c) => c.id === job.autoedit.clipId) : undefined;
  return (
    <div aria-live="polite" className="flex flex-col gap-3 rounded-r border border-line bg-bg p-4">
      <span className="text-[11px] font-bold tracking-[0.08em] text-muted">{t(job.type === "render" ? "live.tagRender" : "live.tagEdit")}</span>
      {job.status !== "failed" && (
        <div role="progressbar" aria-label={t("progress.label")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-2 overflow-hidden rounded bg-line">
          <span className="block h-full bg-accent transition-[width]" style={{ width: `${pct}%` }} />
        </div>
      )}
      <p className="m-0 text-sm" role={job.status === "failed" ? "alert" : undefined}>
        {job.status === "queued" ? t("live.queued") : job.status === "running" ? t("live.running", { step: t.has(`live.steps.${job.step}`) ? t(`live.steps.${job.step}`) : (job.step ?? "") })
          : job.status === "failed" ? t("live.failed", { error: job.error ?? "" }) : t("live.done")}
      </p>
      {job.status === "queued" && <p className="m-0 text-xs text-muted">{t("live.workerHint")}</p>}
      {job.status === "done" && job.type === "autoedit" && job.result?.edl && (
        <>
          <p className="m-0 text-sm text-muted">{t("live.result", { sec: Math.round(job.result.edl.durationSec), cuts: job.result.removedSilences ?? 0 })}</p>
          {clip && <Button className="self-start" onClick={() => onRender(job.result!.edl!, clip)}>{t("live.render")}</Button>}
        </>
      )}
      {href && <a className="min-h-11 py-3 text-accent underline" href={href.url} download>{t("live.download")}</a>}
    </div>
  );
}
