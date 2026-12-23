"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useBoldMotion, useSectionReady } from "@/lib/providers";
import { cx } from "./ui";

/**
 * One block of a screen that loads on its own. Until it is ready it shows a shimmering placeholder of the
 * same size; when it is ready it rises in, `index` steps after the blocks before it.
 */
export function Reveal({ index = 0, ready: readyProp, minH = 96, className, children, as: Tag = "div", label }: {
  index?: number; ready?: boolean; minH?: number; className?: string; children: ReactNode; as?: "div" | "section"; label?: string;
}) {
  const staged = useSectionReady(index);
  const ready = (readyProp ?? true) && staged;
  const t = useTranslations("shell");
  if (!ready) {
    return <div role="status" aria-label={t("loading")} className={cx("bd-skel rounded-r", className)} style={{ minHeight: minH }} />;
  }
  const style: CSSProperties = { animationDelay: `${Math.min(index, 8) * 60}ms` };
  return <Tag aria-label={label} className={cx("bd-enter", className)} style={style}>{children}</Tag>;
}

/** Slides in from the right over a dimmed page. Esc and the backdrop close it; focus moves inside. */
export function Drawer({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const t = useTranslations("shell");
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40">
      <button type="button" aria-label={t("common.close")} onClick={onClose} className="bd-backdrop absolute inset-0 w-full cursor-default border-0 bg-black/45 p-0" />
      <aside ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label}
        className="bd-drawer absolute inset-y-0 right-0 box-border flex w-[min(440px,100%)] flex-col gap-4 overflow-y-auto border-l border-line bg-s1 p-6 outline-none">
        {children}
      </aside>
    </div>
  );
}

/** Full-screen moment for a big result (approved, published). The orange slash runs only in bold motion. */
export function Moment({ show, title, body, onDone, ms = 2000 }: { show: boolean; title: string; body?: string; onDone: () => void; ms?: number }) {
  const bold = useBoldMotion();
  useEffect(() => {
    if (!show) return;
    const id = window.setTimeout(onDone, bold ? ms : Math.min(ms, 1400));
    return () => window.clearTimeout(id);
  }, [show, onDone, ms, bold]);
  if (!show) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center">
      <div className="bd-backdrop absolute inset-0 bg-bg/70" />
      {bold ? <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden"><div className="bd-wipe-band absolute -inset-y-[10%] left-0 w-1/2 bg-accent" /></div> : null}
      <div role="status" className="bd-pop relative flex w-[min(400px,90vw)] flex-col items-center gap-2.5 rounded-r border border-line bg-s1 p-7 text-center" style={{ animationDelay: bold ? "250ms" : "0ms" }}>
        <svg aria-hidden="true" width="56" height="56" viewBox="0 0 56 56" fill="none"><circle cx="28" cy="28" r="26" stroke="var(--bd-ok)" strokeWidth="3" /><path className="bd-check" d="M17 29l7 7 15-16" stroke="var(--bd-ok)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <strong className="text-xl">{title}</strong>
        {body ? <span className="text-muted">{body}</span> : null}
      </div>
    </div>
  );
}

/** The orange slash that sweeps over the content when the screen changes (bold motion only). */
export function RouteWipe({ routeKey }: { routeKey: string }) {
  const bold = useBoldMotion();
  const first = useRef(true);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!bold) return;
    const start = window.setTimeout(() => setRun((n) => n + 1), 0);
    const end = window.setTimeout(() => setRun(0), 760);
    return () => { window.clearTimeout(start); window.clearTimeout(end); };
  }, [routeKey, bold]);
  if (!run) return null;
  return <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 overflow-hidden"><div key={run} className="bd-wipe-band absolute -inset-y-[10%] left-0 w-3/5 bg-accent" /></div>;
}
