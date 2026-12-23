"use client";
import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { BEST_TIMES, CALENDAR_WEEK_START, type Post } from "@brandcd/domain";
import { LinkButton, Button, Card, PageHeader, Pill, cx } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { useSession } from "@/lib/auth";
import { ApproverLinks } from "@/components/approver-links";
import { SHORT } from "@/components/shell";
import { useCurrentBrand, useData, useRepo } from "@/lib/providers";

type View = "week" | "month" | "list";
const DAY = 86400000;
const utc = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`);
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
const postDate = (p: Post) => new Date(`${p.scheduledAt}:00Z`);
const tone = (s: Post["state"]) => (s === "ready_for_client" ? "accent" : s === "approved" || s === "scheduled" ? "ok" : s === "published" ? "muted" : s === "on_hold" || s === "failed" ? "warn" : "line");
const dot = { accent: "bg-accent", ok: "bg-ok", muted: "bg-muted", warn: "bg-warn", line: "bg-line" } as const;

export function CalendarScreen() {
  const { session } = useSession();
  const t = useTranslations("calendar");
  const f = useFormatter();
  const brand = useCurrentBrand();
  const repo = useRepo();
  const { posts: all } = useData();
  const [view, setView] = useState<View>("week");
  const [cursor, setCursor] = useState(CALENDAR_WEEK_START);
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [gaps, setGaps] = useState<string[]>([]);
  const posts = useMemo(() => all.filter((p) => p.brandId === brand?.id), [all, brand?.id]);
  const waiting = useMemo(() => posts.filter((p) => p.state === "ready_for_client").sort((a, b) => (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? "")), [posts]);
  const onHold = posts.filter((p) => p.state === "on_hold");
  if (!brand) return null;

  const at = (p: Post, o: { weekday?: "short"; month?: "short"; day?: "numeric"; hour?: "numeric"; minute?: "2-digit" }) => f.dateTime(postDate(p), { timeZone: "UTC", ...o });
  const time = (p: Post) => at(p, { hour: "numeric", minute: "2-digit" });
  const nets = (p: Post) => p.networks.map((n) => SHORT[n]).join(" ");
  const start = utc(cursor);
  const move = (dir: 1 | -1) => {
    if (view === "month") setCursor(isoDay(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + dir, 1))));
    else setCursor(isoDay(addDays(start, 7 * dir)));
  };
  const label = view === "month"
    ? f.dateTime(start, { month: "long", year: "numeric", timeZone: "UTC" })
    : `${f.dateTime(start, { month: "short", day: "numeric", timeZone: "UTC" })} – ${f.dateTime(addDays(start, 6), { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}`;
  const exp = waiting.find((p) => p.id === selected) ?? waiting[0];

  const staffLive = session.status === "ready" && session.role !== "approver"; // D6: with real accounts only the approver approves
  const approve = (p: Post) => { repo.setPostState(p.id, "approved"); repo.setPostState(p.id, "scheduled"); setStatus(t("approvedMsg", { title: p.title })); };
  const request = (p: Post) => { repo.setPostState(p.id, "changes_requested"); setStatus(t("changesMsg", { title: p.title })); };
  const autoFill = () => {
    const todo = posts.filter((p) => !p.scheduledAt && !["published", "on_hold", "failed"].includes(p.state));
    if (!todo.length) { setStatus(t("autoNone")); return; }
    const taken = new Set(posts.filter((p) => p.scheduledAt).map((p) => p.scheduledAt!.slice(0, 10)));
    let d = utc(cursor);
    todo.forEach((p) => {
      while (taken.has(isoDay(d))) d = addDays(d, 1);
      const when = `${isoDay(d)}T${BEST_TIMES[p.networks[0] ?? "instagram"] ?? "12:00"}`;
      taken.add(isoDay(d));
      repo.patchPost(p.id, { scheduledAt: when });
    });
    setStatus(t("autoDone", { count: todo.length }));
  };
  const gap = (day: string) => {
    repo.addIdea(brand.id, t("gapIdea", { date: f.dateTime(utc(day), { month: "short", day: "numeric", timeZone: "UTC" }) }), "ai-evergreen");
    setGaps((g) => [...g, day]);
    setStatus(t("gapMsg"));
  };

  const card = (p: Post) => {
    const k = tone(p.state);
    return (
      <div key={p.id} className={cx("flex flex-col gap-0.5 rounded-rs p-2 text-xs", k === "accent" ? "border border-accent bg-soft" : "bg-s2")}>
        <span className="text-muted">{time(p)} · {nets(p)}</span>
        <span className="font-semibold">{p.title}</span>
        <span className={cx("text-[11px]", k === "accent" ? "text-accent" : k === "ok" ? "text-ok" : k === "warn" ? "text-warn" : "text-muted")}><span aria-hidden className={cx("mr-1.5 inline-block size-[7px] rounded-full", dot[k])} />{t(`state.${p.state}`)}</span>
      </div>
    );
  };

  const on = (day: Date) => posts.filter((p) => p.scheduledAt?.startsWith(isoDay(day))).sort((a, b) => a.scheduledAt!.localeCompare(b.scheduledAt!));
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const weekHasPosts = days.some((d) => on(d).length > 0);
  const firstGap = weekHasPosts ? isoDay(days.find((d) => on(d).length === 0 && !gaps.includes(isoDay(d))) ?? start) : "";
  const monthFirst = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  const gridStart = addDays(monthFirst, -((monthFirst.getUTCDay() + 6) % 7));
  const monthDays = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const wd = (d: Date) => f.dateTime(d, { weekday: "short", timeZone: "UTC" });
  const listed = [...posts].sort((a, b) => (a.scheduledAt ?? "9").localeCompare(b.scheduledAt ?? "9"));

  return (
    <>
      <PageHeader kicker={t("kicker", { brand: brand.name })} title={t("title")}>
        <div role="group" aria-label={t("viewLabel")} className="flex gap-1 rounded-rs border border-line bg-s1 p-[3px] text-sm">
          {(["week", "month", "list"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
              className={cx("min-h-11 min-w-11 cursor-pointer rounded-[6px] border-0 px-3", view === v ? "bg-line font-semibold text-ink" : "bg-transparent text-muted")}>{t(`views.${v}`)}</button>
          ))}
        </div>
        <Button onClick={autoFill}>{t("autoFill")}</Button>
      </PageHeader>
      <p role="status" aria-live="polite" className={cx("m-0 text-sm text-muted", !status && "sr-only")}>{status}</p>

      {onHold.length > 0 && (
        <section aria-label={t("holdTitle", { count: onHold.length })} className="flex flex-wrap items-center justify-between gap-3 rounded-r border border-warn bg-s1 p-4">
          <div className="flex flex-col gap-1">
            <h2 className="m-0 text-base text-warn">{t("holdTitle", { count: onHold.length })}</h2>
            <p className="m-0 text-sm text-muted">{t("holdBody")}</p>
            <ul className="m-0 list-none p-0 text-sm">{onHold.map((p) => <li key={p.id}>{p.title} · {at(p, { month: "short", day: "numeric" })} · {time(p)}</li>)}</ul>
          </div>
          <LinkButton href={`/b/${brand.id}/states`}>{t("holdLink")}</LinkButton>
        </section>
      )}

      <ApproverLinks brandId={brand.id} />

      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="wait-h" className="flex min-w-0 flex-[1_1_340px] flex-col gap-3">
          <div className="flex items-baseline justify-between"><h2 id="wait-h" className="m-0 text-base">{t("waiting")}</h2><span className="text-xs text-muted" aria-label={t("waitingCount", { count: waiting.length })}>{waiting.length}</span></div>
          {waiting.length === 0 && <Card className="text-sm text-muted">{t("emptyWaiting")}</Card>}
          {waiting.map((p) => p.id === exp?.id ? (
            <article key={p.id} className="flex flex-col gap-3 rounded-r border border-accent bg-s1 p-4">
              <div className="flex gap-3.5">
                <div role="img" aria-label={t("cover")} className="grid h-[152px] w-[86px] flex-none place-items-center rounded-rs bg-s2 text-center text-[11px] text-muted">{t("cover")}</div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-xs text-muted">{t(`kind.${p.kind}`)}{p.durationSec ? ` · 0:${String(p.durationSec).padStart(2, "0")}` : ""}{p.face ? ` · ${t("faceOn")}` : ""}</span>
                  <h3 className="m-0 text-base">{p.title}</h3>
                  <p className="m-0 text-[13px] text-muted">{p.caption}</p>
                  {p.scheduledAt && <span className="text-[13px]">{at(p, { weekday: "short", month: "short", day: "numeric" })} · {time(p)} <span className="text-muted">· {t("bestTime")}</span></span>}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {p.networks.map((n, i) => <Pill key={n} tone={i === 0 ? "ink" : "line"}>{t(`net.${n}`)}</Pill>)}
                <span className="px-2.5 text-muted">{t("adapted")}</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {staffLive ? <p className="m-0 flex-[1_1_200px] text-xs text-muted">{t("approveByClient")}</p>
                  : <Button variant="primary" className="flex-[1_1_120px]" onClick={() => approve(p)}>{t("approve")}</Button>}
                <LinkButton href={`/b/${brand.id}/studio`} className="flex-[1_1_120px]">{t("openEditor")}</LinkButton>
                <Button className="flex-[1_1_120px]" onClick={() => request(p)}>{t("request")}</Button>
              </div>
            </article>
          ) : (
            <article key={p.id} className="flex items-center gap-3.5 rounded-r border border-line bg-s1 p-3.5">
              <div aria-hidden className="grid h-[70px] w-14 flex-none place-items-center rounded-rs bg-s2 text-[10px] text-muted">{t(`thumb.${p.kind}`)}</div>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-semibold">{p.title}</span>
                <span className="text-xs text-muted">{p.networks.map((n) => t(`net.${n}`)).join(" · ")}{p.scheduledAt ? ` · ${at(p, { weekday: "short", month: "short", day: "numeric" })} · ${time(p)}` : ""}</span>
              </div>
              <Button onClick={() => setSelected(p.id)}>{t("review")}</Button>
            </article>
          ))}
        </section>

        <section aria-label={label} className="flex min-w-0 flex-[2_1_560px] flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {view !== "list" && <>
              <Button aria-label={t(view === "month" ? "prevMonth" : "prevWeek")} className="min-w-11 px-0" onClick={() => move(-1)}><svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m15 6-6 6 6 6" /></svg></Button>
              <h2 className="m-0 text-base" aria-live="polite">{label}</h2>
              <Button aria-label={t(view === "month" ? "nextMonth" : "nextWeek")} className="min-w-11 px-0" onClick={() => move(1)}><svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m9 6 6 6-6 6" /></svg></Button>
            </>}
            {view === "list" && <h2 className="m-0 text-base">{t("views.list")}</h2>}
            <span className="text-xs text-muted">{t("timeZone")}</span>
            <span className="ml-auto flex gap-3.5 text-xs text-muted">
              {(["ok", "accent", "muted"] as const).map((k) => <span key={k}><span aria-hidden className={cx("mr-1.5 inline-block size-2 rounded-full", dot[k])} />{t(`legend.${k}`)}</span>)}
            </span>
          </div>

          {view === "week" && (
            <div className="overflow-x-auto rounded-r border border-line bg-s1">
              <div className="grid min-w-[640px] grid-cols-7">
                {days.map((d, i) => <div key={`h${i}`} className={cx("border-b border-line px-2.5 py-3 text-xs uppercase text-muted", i < 6 && "border-r")}>{wd(d)} <strong className="text-[15px] text-ink">{d.getUTCDate()}</strong></div>)}
                {days.map((d, i) => {
                  const list = on(d); const key = isoDay(d);
                  return (
                    <div key={key} className={cx("flex min-h-[500px] flex-col gap-2 p-2", i < 6 && "border-r border-line")}>
                      {list.map(card)}
                      {list.length === 0 && !gaps.includes(key) && key === firstGap && (
                        <button type="button" onClick={() => gap(key)} className="min-h-11 cursor-pointer rounded-rs border border-dashed border-line bg-transparent p-2 text-xs text-muted hover:text-ink">{t("gap")}</button>
                      )}
                      {gaps.includes(key) && <span className="rounded-rs border border-dashed border-ok p-2 text-xs text-ok">{t("gapDone")}</span>}
                    </div>
                  );
                })}
              </div>
              {days.every((d) => on(d).length === 0) && <p className="m-0 border-t border-line p-4 text-sm text-muted">{t("emptyWeek")}</p>}
            </div>
          )}

          {view === "month" && (
            <div className="overflow-x-auto rounded-r border border-line bg-s1">
              <div className="grid min-w-[640px] grid-cols-7">
                {monthDays.slice(0, 7).map((d, i) => <div key={`m${i}`} className="border-b border-r border-line px-2.5 py-2 text-xs uppercase text-muted">{wd(d)}</div>)}
                {monthDays.map((d) => {
                  const list = on(d); const inMonth = d.getUTCMonth() === start.getUTCMonth();
                  return (
                    <div key={isoDay(d)} className={cx("flex min-h-24 flex-col gap-1 border-b border-r border-line p-1.5 text-xs", !inMonth && "opacity-50")}>
                      <span className="text-muted">{d.getUTCDate()}</span>
                      {list.map((p) => <span key={p.id} className="truncate"><span aria-hidden className={cx("mr-1 inline-block size-[7px] rounded-full", dot[tone(p.state)])} />{p.title}<span className="sr-only"> · {t(`state.${p.state}`)}</span></span>)}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {view === "list" && (
            <ol className="m-0 flex list-none flex-col rounded-r border border-line bg-s1 p-0">
              {listed.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line p-3 text-sm last:border-b-0">
                  <span aria-hidden className={cx("size-2 rounded-full", dot[tone(p.state)])} />
                  <span className="w-40 text-muted">{p.scheduledAt ? `${at(p, { weekday: "short", month: "short", day: "numeric" })} · ${time(p)}` : t("unscheduled")}</span>
                  <span className="min-w-0 flex-1 font-semibold">{p.title}</span>
                  <span className="text-xs text-muted">{nets(p)}</span>
                  <span className="text-xs text-muted">{t(`state.${p.state}`)}</span>
                </li>
              ))}
              {listed.length === 0 && <li className="p-4 text-sm text-muted">{t("emptyWeek")}</li>}
            </ol>
          )}
          <Link href={`/b/${brand.id}/publish`} className="min-h-11 self-start py-3 text-sm text-muted">{t("toPublish")}</Link>
        </section>
      </div>
    </>
  );
}
