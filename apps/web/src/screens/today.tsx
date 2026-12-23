"use client";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Reveal } from "@/components/motion";
import { useData } from "@/lib/providers";
import { cx } from "@/components/ui";

const TABS = [["today", "/today"], ["approvals", "/b/legality/approvals"], ["create", "/b/legality/studio"], ["inbox", "/b/legality/inbox"], ["more", "/settings"]] as const;

/** Phone home for the team: what needs you, what goes out today, and a bottom bar with labels. */
export function TodayScreen() {
  const t = useTranslations("today");
  const { posts, threads, brands, today } = useData();
  const name = (id: string) => brands.find((b) => b.id === id)?.name ?? id;
  const needs = [
    ...posts.filter((p) => p.state === "changes_requested").map((p) => ({ id: p.id, tone: "danger", tag: t("tag.changes"), text: p.title, sub: name(p.brandId), href: `/b/${p.brandId}/approvals` })),
    ...posts.filter((p) => p.state === "needs_check").map((p) => ({ id: p.id, tone: "warn", tag: t("tag.check"), text: p.title, sub: name(p.brandId), href: `/b/${p.brandId}/approvals` })),
    ...brands.filter((b) => b.expired.length).map((b) => ({ id: `x-${b.id}`, tone: "danger", tag: t("tag.expired"), text: t("expiredText", { brand: b.name }), sub: "", href: "/settings#accounts" })),
    ...threads.filter((th) => th.flag === "client" && !th.handled).map((th) => ({ id: th.id, tone: "muted", tag: t("tag.lead"), text: th.person, sub: name(th.brandId), href: `/b/${th.brandId}/inbox` })),
  ];
  const set = posts.filter((p) => (p.state === "scheduled" || p.state === "approved") && p.scheduledAt && p.scheduledAt >= today)
    .sort((a, b) => (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? ""));
  const todays = set.filter((p) => p.scheduledAt?.startsWith(today));
  const going = todays.length ? todays : set.slice(0, 3);
  const f = useFormatter();
  const when = (iso?: string) => (iso ? (todays.length ? iso.slice(11, 16) : f.dateTime(new Date(iso), { weekday: "short", hour: "2-digit", minute: "2-digit" })) : "");

  return (
    <div className="flex flex-1 flex-col gap-5 pb-24">
      <header className="flex flex-col gap-1">
        <span className="text-[11px] tracking-[0.2em] text-muted uppercase">{t("kicker")}</span>
        <h1 className="font-display m-0 text-[34px] leading-tight [font-family:var(--bd-display)]">{t("title", { count: needs.length })}</h1>
      </header>

      <Reveal index={0} as="section" label={t("needs")} minH={160} className="flex flex-col gap-2">
        <h2 className="m-0 text-base">{t("needs")}</h2>
        {needs.length ? needs.slice(0, 6).map((n) => (
          <Link key={n.id} href={n.href} className="flex min-h-14 flex-col justify-center gap-0.5 rounded-r border border-line bg-s1 px-4 py-3">
            <span className={cx("text-[11px] font-semibold", n.tone === "danger" ? "text-danger" : n.tone === "warn" ? "text-warn" : "text-muted")}>{n.tag}</span>
            <span className="text-[15px]">{n.text}</span>
            {n.sub ? <span className="text-xs text-muted">{n.sub}</span> : null}
          </Link>
        )) : <p className="m-0 rounded-r border border-line p-4 text-[13px] text-muted">{t("allClear")}</p>}
      </Reveal>

      <Reveal index={1} as="section" label={t("goingOut")} minH={120} className="flex flex-col gap-2">
        <h2 className="m-0 text-base">{t(todays.length ? "goingOut" : "nextUp")}</h2>
        {going.length ? (
          <ul className="m-0 flex list-none flex-col p-0">
            {going.map((p) => (
              <li key={p.id} className="flex min-h-12 items-center gap-3 border-t border-line py-2 text-[14px] first:border-t-0">
                <span className="w-20 text-xs text-muted">{when(p.scheduledAt)}</span>
                <span className="flex-1">{p.title}<br /><span className="text-xs text-muted">{name(p.brandId)}</span></span>
              </li>
            ))}
          </ul>
        ) : <p className="m-0 text-[13px] text-muted">{t("nothingToday")}</p>}
      </Reveal>

      <nav aria-label={t("tabs")} className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bg">
        <ul className="mx-auto flex max-w-[430px] list-none p-0">
          {TABS.map(([k, href]) => (
            <li key={k} className="flex-1">
              <Link href={href} aria-current={k === "today" ? "page" : undefined}
                className={cx("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]", k === "create" ? "font-semibold text-accent" : k === "today" ? "text-ink" : "text-muted")}>
                <span aria-hidden className={cx("block size-1.5 rounded-full", k === "today" ? "bg-accent" : "bg-transparent")} />
                {t(`tab.${k}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
