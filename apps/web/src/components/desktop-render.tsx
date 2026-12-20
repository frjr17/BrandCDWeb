"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { EditList } from "@brandcd/domain";
import { Button } from "@/components/ui";
import { assignClips, clipIdsOf, isDesktop, outputName, pickFootage, renderLocal } from "@/lib/desktop";

/** "Render on this computer": only appears inside the Linux desktop app. Uses the local FFmpeg, no upload. */
export function DesktopRender({ edl, title }: { edl: EditList; title: string }) {
  const t = useTranslations("studio");
  const [desktop, setDesktop] = useState(false);
  const [files, setFiles] = useState<string[]>([]);
  const [state, setState] = useState<{ kind: "idle" | "working" | "done" | "error"; text?: string }>({ kind: "idle" });
  useEffect(() => { setDesktop(isDesktop()); }, []);
  if (!desktop) return null;
  const ids = clipIdsOf(edl);
  const { clips, missing } = assignClips(edl, files);
  const pick = async () => { try { setFiles(await pickFootage()); setState({ kind: "idle" }); } catch (e) { setState({ kind: "error", text: String(e) }); } };
  const render = async () => {
    setState({ kind: "working" });
    try { setState({ kind: "done", text: await renderLocal(edl, clips, outputName(title)) }); }
    catch (e) { setState({ kind: "error", text: typeof e === "string" ? e : (e as Error).message }); }
  };
  return (
    <section aria-label={t("desktop.title")} className="flex flex-col gap-2 rounded-r border border-line bg-bg p-4">
      <h3 className="m-0 text-base">{t("desktop.title")}</h3>
      <p className="m-0 text-xs text-muted">{t("desktop.note")}</p>
      <Button className="self-start" onClick={pick}>{t("desktop.pick")}</Button>
      {files.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0 text-xs">
          {ids.map((id) => <li key={id} className={clips[id] ? "text-muted" : "text-warn"}><span className="font-semibold text-ink">{id}</span> → <span className="break-all">{clips[id] ?? t("desktop.missing")}</span></li>)}
        </ul>
      )}
      <Button variant="primary" className="self-start" disabled={files.length === 0 || missing.length > 0 || state.kind === "working"} onClick={render}>{t("desktop.render")}</Button>
      <p role={state.kind === "error" ? "alert" : "status"} className={state.kind === "error" ? "m-0 text-sm text-danger" : "m-0 text-sm text-muted"}>
        {state.kind === "working" ? t("desktop.working") : state.kind === "done" ? t("desktop.done", { path: state.text ?? "" }) : state.kind === "error" ? t("desktop.error", { error: state.text ?? "" }) : ""}
      </p>
    </section>
  );
}
