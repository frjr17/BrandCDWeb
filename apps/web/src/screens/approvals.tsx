"use client";
import { useCallback, useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { Post, PostState } from "@brandcd/domain";
import { Button, Input, Label, LinkButton, PageHeader, cx } from "@/components/ui";
import { Drawer, Moment, Reveal } from "@/components/motion";
import { SHORT } from "@/components/shell";
import { useSession } from "@/lib/auth";
import { useCurrentBrand, useData, useRepo } from "@/lib/providers";

type Column = "draft" | "check" | "client" | "changes" | "scheduled";
const COLUMNS: { key: Column; states: PostState[] }[] = [
  { key: "draft", states: ["draft"] },
  { key: "check", states: ["needs_check"] },
  { key: "client", states: ["ready_for_client"] },
  { key: "changes", states: ["changes_requested"] },
  { key: "scheduled", states: ["approved", "scheduled", "on_hold", "publishing", "failed"] },
];
const stepState = (s: PostState) => ({
  internal: s === "draft" ? "todo" : "done",
  check: s === "draft" ? "todo" : s === "needs_check" ? "now" : "done",
  client: s === "ready_for_client" ? "now" : s === "changes_requested" ? "changes" : ["approved", "scheduled", "on_hold", "publishing", "published", "failed"].includes(s) ? "done" : "todo",
}) as const;
const stepTone = { done: "text-ok", now: "text-warn", changes: "text-warn", todo: "text-muted" } as const;

export function ApprovalsScreen() {
  const t = useTranslations("approvals");
  const tn = useTranslations("shell");
  const f = useFormatter();
  const brand = useCurrentBrand();
  const repo = useRepo();
  const { session } = useSession();
  const { posts: all } = useData();
  const [openId, setOpenId] = useState<string | null>(null);
  const [moment, setMoment] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [status, setStatus] = useState("");
  const posts = useMemo(() => all.filter((p) => p.brandId === brand?.id), [all, brand?.id]);
  const close = useCallback(() => setOpenId(null), []);
  const done = useCallback(() => setMoment(null), []);
  if (!brand) return null;

  const open = posts.find((p) => p.id === openId);
  const staffLive = session.status === "ready" && session.role !== "approver"; // D6: with real accounts only the approver approves
  const when = (p: Post) => p.scheduledAt ? f.dateTime(new Date(`${p.scheduledAt}:00Z`), { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : t("noDate");
  const move = (p: Post, to: PostState, msg: string) => { repo.setPostState(p.id, to); setStatus(msg); };
  const approve = (p: Post) => {
    repo.setPostState(p.id, "approved"); repo.setPostState(p.id, "scheduled");
    setOpenId(null); setMoment(when(p));
  };
  const overdue = (p: Post) => p.state === "needs_check";

  return (
    <>
      <PageHeader kicker={t("kicker", { brand: brand.name })} title={t("title")}>
        <Button onClick={() => setStatus(t("reminded"))}>{t("remind")}</Button>
      </PageHeader>
      <p className="m-0 text-xs text-muted" aria-live="polite">{status}</p>

      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[880px] grid-cols-5 gap-3">
          {COLUMNS.map((c, ci) => {
            const items = posts.filter((p) => c.states.includes(p.state));
            return (
              <Reveal key={c.key} index={ci} as="section" label={t(`col.${c.key}`)} minH={220} className="flex flex-col gap-2.5">
                <h2 className="m-0 text-[13px] font-semibold text-muted">{t(`col.${c.key}`)} · {items.length}</h2>
                {items.length === 0 ? <p className="m-0 rounded-r border border-dashed border-line p-3 text-xs text-muted">{t("empty")}</p> : null}
                {items.map((p) => (
                  <button key={p.id} type="button" onClick={() => { setOpenId(p.id); setComment(""); }}
                    className={cx("flex min-h-11 cursor-pointer flex-col gap-1.5 rounded-r border bg-s1 p-3 text-left text-ink", openId === p.id ? "border-2 border-accent" : overdue(p) ? "border-warn" : "border-line")}>
                    <span className="text-[11px] text-muted">{t(`kind.${p.kind}`)} · {p.networks.map((n) => SHORT[n]).join(" ")}</span>
                    <strong className="text-[13px] leading-snug">{p.title}</strong>
                    <span className={cx("text-xs", p.state === "on_hold" || p.state === "failed" ? "text-danger" : c.key === "scheduled" ? "text-ok" : overdue(p) ? "text-warn" : "text-muted")}>
                      {t(`state.${p.state}`)} · {when(p)}
                    </span>
                  </button>
                ))}
              </Reveal>
            );
          })}
        </div>
      </div>
      <p className="m-0 text-xs text-muted">{t("stepsNote")}</p>

      <Drawer open={!!open} onClose={close} label={open ? t("detail", { title: open.title }) : ""}>
        {open ? (() => {
          const st = stepState(open.state);
          return (<>
            <div className="flex items-start justify-between gap-3">
              <h2 className="m-0 text-lg">{open.title}</h2>
              <button type="button" onClick={close} aria-label={tn("common.close")} className="grid size-11 flex-none cursor-pointer place-items-center rounded-rs border border-line bg-transparent text-ink">✕</button>
            </div>
            <div className="grid h-44 place-items-center rounded-r bg-s2 text-xs text-muted">{t(`kind.${open.kind}`)} · {when(open)}</div>
            <ol className="m-0 flex list-none flex-col gap-1.5 p-0 text-[13px]">
              {(["internal", "check", "client"] as const).map((k, i) => (
                <li key={k} className="flex justify-between gap-3"><span>{i + 1} · {t(`steps.${k}`)}</span><span className={stepTone[st[k]]}>{t(`stepState.${st[k]}`)}</span></li>
              ))}
            </ol>
            <section aria-label={t("comments")} className="flex flex-col gap-2">
              <h3 className="m-0 text-sm">{t("comments")} · {open.comments?.length ?? 0}</h3>
              {(open.comments ?? []).map((c, i) => (
                <p key={i} className="m-0 rounded-r bg-s2 px-3 py-2 text-[13px]"><span className="text-muted">{c.by} · {t("atSec", { time: `${Math.floor(c.atSec / 60)}:${String(c.atSec % 60).padStart(2, "0")}` })}</span><br />{c.text}</p>
              ))}
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!comment.trim()) return; repo.addPostComment(open.id, 0, comment.trim(), t("you")); setComment(""); }}>
                <Label htmlFor="ap-c" className="sr-only">{t("commentLabel")}</Label>
                <Input id="ap-c" value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t("commentPlaceholder")} />
                <Button type="submit">{t("send")}</Button>
              </form>
            </section>
            <p className="m-0 text-xs text-muted">{t("activity", { edited: open.editedAt ? f.dateTime(new Date(open.editedAt), { month: "short", day: "numeric" }) : "—", approved: open.approvedAt ? f.dateTime(new Date(open.approvedAt), { month: "short", day: "numeric" }) : "—" })}</p>
            <div className="mt-auto flex flex-wrap gap-2.5">
              {open.state === "draft" ? <Button variant="primary" className="flex-1" onClick={() => move(open, "needs_check", t("sentCheck"))}>{t("sendCheck")}</Button> : null}
              {open.state === "needs_check" ? <Button variant="primary" className="flex-1" onClick={() => move(open, "ready_for_client", t("sentClient"))}>{t("sendClient")}</Button> : null}
              {open.state === "ready_for_client" ? (staffLive
                ? <p className="m-0 flex-1 text-xs text-muted">{t("clientApproves")}</p>
                : <>
                  <Button variant="primary" className="flex-1" onClick={() => approve(open)}>{t("approve")}</Button>
                  <Button className="flex-1" onClick={() => move(open, "changes_requested", t("changesMsg"))}>{t("requestChanges")}</Button>
                </>) : null}
              {open.state === "changes_requested" ? <LinkButton variant="primary" className="flex-1" href={`/b/${brand.id}/studio`}>{t("newVersion")}</LinkButton> : null}
              <LinkButton className="flex-1" href={`/b/${brand.id}/publish`}>{t("preview")}</LinkButton>
            </div>
          </>);
        })() : null}
      </Drawer>

      <Moment show={!!moment} title={t("momentTitle")} body={moment ?? ""} onDone={done} />
    </>
  );
}
