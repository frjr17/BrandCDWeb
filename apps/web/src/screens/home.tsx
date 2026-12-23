"use client";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useData } from "@/lib/providers";
import { Kicker, PageHeader, cx } from "@/components/ui";
import { SHORT } from "@/components/shell";
import { AddBrand } from "@/components/add-brand";
import { TeamCard } from "@/components/team-card";

export function HomeScreen() {
  const t = useTranslations("home");
  const tn = useTranslations("shell");
  const f = useFormatter();
  const { brands, posts, today } = useData();
  const waiting = posts.filter((p) => p.brandId === "legality" && p.state === "ready_for_client").length;
  const onHold = brands.find((b) => b.expired.length > 0);
  const date = f.dateTime(new Date(`${today}T12:00:00`), { weekday: "long", month: "short", day: "numeric" });
  const cards = [
    { k: "approval", href: "/b/legality/approvals", tone: "text-warn", vals: { count: waiting } },
    { k: "disconnected", href: "/b/aldia/states", tone: "text-danger", vals: {} },
    { k: "pulse", href: "/b/legality/pulse", tone: "text-accent", vals: {} },
    { k: "quiet", href: "/b/pocketledger/ideas", tone: "text-muted", vals: {} },
  ] as const;
  return (
    <>
      <PageHeader kicker={t("kicker", { date })} title={t("title")}>
        <AddBrand />
      </PageHeader>
      <section aria-label={t("needs")} className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3">
        {cards.map((c) => (
          <Link key={c.k} href={c.k === "disconnected" && onHold ? `/b/${onHold.id}/states` : c.href} className={cx("flex flex-col gap-1.5 rounded-r border bg-s1 p-4 no-underline hover:bg-s2", c.k === "approval" && waiting ? "border-warn" : "border-line")}>
            <span className={cx("text-[11px] font-bold tracking-[0.06em]", c.tone)}>{t(`cards.${c.k}.tag`)}</span>
            <span className="font-semibold">{t(`cards.${c.k}.title`, c.vals)}</span>
            <span className="text-xs text-muted">{t(`cards.${c.k}.body`)}</span>
          </Link>
        ))}
      </section>
      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="brands-h" className="flex min-w-0 flex-[2_1_480px] flex-col gap-3">
          <h2 id="brands-h" className="m-0 text-base">{t("brands")}</h2>
          {brands.map((b) => (
            <Link key={b.id} href={`/b/${b.id}/ideas`} className="flex flex-col gap-3 rounded-r border border-line bg-s1 p-4 no-underline hover:bg-s2">
              <span className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-rs border border-line bg-bg text-xs font-bold text-accent">{b.initials}</span>
                <span className="flex flex-col"><span className="font-semibold">{b.name}</span><span className="text-xs text-muted">{b.networks.map((n) => SHORT[n]).join(" · ")}</span></span>
              </span>
              <span className="grid grid-cols-3 gap-3 text-xs">
                <span className="flex flex-col"><span className="text-muted">{t("thisWeek")}</span><span className="font-semibold">{t(b.stats.scheduledOnHold ? "scheduledHold" : "scheduled", { count: b.stats.scheduledThisWeek })}</span></span>
                <span className="flex flex-col"><span className="text-muted">{t("waiting")}</span><span className="font-semibold">{b.stats.waitingApproval}</span></span>
                <span className="flex flex-col"><span className="text-muted">{t("lastPost")}</span><span className="font-semibold">{t("daysAgo", { count: b.stats.lastPostDaysAgo })}</span></span>
              </span>
            </Link>
          ))}
          <Link href="/b/legality/brand-kit" className="flex min-h-11 items-center justify-center rounded-r border border-dashed border-line p-4 text-muted no-underline">{t("addBrandCard")}</Link>
        </section>
        <TeamCard />
      </div>
      <Kicker className="sr-only">{tn("nav.home")}</Kicker>
    </>
  );
}
