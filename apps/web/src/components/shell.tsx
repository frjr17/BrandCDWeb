"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { useData, useCurrentBrand, useTheme } from "@/lib/providers";
import { useSession } from "@/lib/auth";
import { cx } from "./ui";
import { RouteWipe } from "./motion";

type NavKey = "home" | "pulse" | "ideas" | "plan" | "studio" | "library" | "approvals" | "calendar" | "inbox" | "insights" | "reports" | "brand-kit" | "settings";
/** Menu groups, in the order of the loop (canvas 12-23-2026). `null` = no group label. */
export const NAV_GROUPS: [string | null, NavKey[]][] = [
  [null, ["home", "pulse"]],
  ["plan", ["ideas", "plan"]],
  ["create", ["studio", "library"]],
  ["publish", ["approvals", "calendar"]],
  ["engage", ["inbox"]],
  ["measure", ["insights", "reports"]],
  ["brand", ["brand-kit", "settings"]],
];
export const SHORT: Record<string, string> = { instagram: "IG", tiktok: "TT", linkedin: "LI", facebook: "FB" };

export function hrefFor(key: NavKey, brandId: string) {
  if (key === "home") return "/";
  if (key === "settings") return "/settings";
  return `/b/${brandId}/${key}`;
}

/** Only shown when a real member is signed in (not in the mock demo). */
function SignOut() {
  const t = useTranslations("shell");
  const { session, signOut } = useSession();
  if (session.status !== "ready") return null;
  return (
    <div className="flex flex-col gap-1">
      <span className="truncate text-xs text-muted">{session.user.email}</span>
      <button type="button" onClick={signOut} className="flex min-h-11 cursor-pointer items-center rounded-rs border border-line bg-transparent px-2.5 text-left text-ink">{t("signOut")}</button>
    </div>
  );
}

function BrandSwitcher() {
  const t = useTranslations("shell");
  const { brands } = useData();
  const brand = useCurrentBrand();
  const [open, setOpen] = useState(false);
  const label = brand?.name ?? t("allBrands");
  return (
    <div className="relative max-sm:hidden">
      <button type="button" aria-expanded={open} aria-controls="brand-menu" onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-r border border-line bg-s2 p-2.5 text-left text-ink">
        <span className="grid size-8 flex-none place-items-center rounded-rs border border-line bg-bg text-xs font-bold text-accent">{brand?.initials ?? "ALL"}</span>
        <span className="flex min-w-0 flex-1 flex-col"><span className="font-semibold">{label}</span><span className="text-xs text-muted">{t("switchBrand")}</span></span>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="m7 10 5-5 5 5M7 14l5 5 5-5" /></svg>
      </button>
      {open && (
        <ul id="brand-menu" className="bd-pop absolute inset-x-0 top-full z-20 mt-1 m-0 list-none rounded-r border border-line bg-s2 p-1">
          <li><Link href="/" onClick={() => setOpen(false)} className="flex min-h-11 items-center rounded-rs px-3 no-underline hover:bg-soft">{t("allBrands")}</Link></li>
          {brands.map((b) => (
            <li key={b.id}><Link href={`/b/${b.id}/ideas`} onClick={() => setOpen(false)} aria-current={brand?.id === b.id ? "true" : undefined}
              className="flex min-h-11 items-center gap-2 rounded-rs px-3 no-underline hover:bg-soft"><span className="w-6 text-xs font-bold text-accent">{b.initials}</span>{b.name}</Link></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function LocaleSwitch() {
  const t = useTranslations("shell");
  const locale = useLocale();
  const path = usePathname();
  return (
    <div className="flex items-center gap-1 text-xs" role="group" aria-label={t("language")}>
      {(["es", "en"] as const).map((l) => (
        <Link key={l} href={path} locale={l} aria-current={locale === l ? "true" : undefined} hrefLang={l}
          className={cx("inline-flex min-h-11 min-w-11 items-center justify-center rounded-rs no-underline", locale === l ? "bg-soft font-semibold text-ink" : "text-muted")}>{l.toUpperCase()}</Link>
      ))}
    </div>
  );
}

/** Counts that the menu shows next to Approvals and Inbox for the current brand. */
function useBadges(brandId: string) {
  const { posts, threads } = useData();
  return {
    approvals: posts.filter((p) => p.brandId === brandId && ["needs_check", "ready_for_client", "changes_requested"].includes(p.state)).length,
    inbox: threads.filter((t) => t.brandId === brandId && !t.handled).length,
  } as Partial<Record<NavKey, number>>;
}

/** What needs a person right now, across brands. Built from the same data as the screens. */
export function useNotifications() {
  const t = useTranslations("shell.notify");
  const { posts, brands, threads, trends } = useData();
  return useMemo(() => {
    const out: { id: string; tag: string; tone: "warn" | "danger" | "muted" | "accent"; text: string; href: string }[] = [];
    for (const p of posts.filter((x) => x.state === "changes_requested")) out.push({ id: `c-${p.id}`, tag: t("needsYou"), tone: "warn", text: t("changes", { title: p.title }), href: `/b/${p.brandId}/approvals` });
    for (const b of brands.filter((x) => x.expired.length > 0)) out.push({ id: `e-${b.id}`, tag: t("failed"), tone: "danger", text: t("expired", { brand: b.name }), href: "/settings#accounts" });
    for (const p of posts.filter((x) => x.state === "ready_for_client")) out.push({ id: `w-${p.id}`, tag: t("waiting"), tone: "warn", text: t("waitingClient", { title: p.title }), href: `/b/${p.brandId}/approvals` });
    for (const th of threads.filter((x) => x.flag === "client" && !x.handled)) out.push({ id: `l-${th.id}`, tag: t("lead"), tone: "muted", text: t("leadText", { person: th.person }), href: `/b/${th.brandId}/inbox` });
    for (const tr of trends.filter((x) => x.velocity === "rising-fast")) {
      const best = Object.entries(tr.fit).sort((a, b) => b[1] - a[1])[0];
      if (best && best[1] >= 80) out.push({ id: `p-${tr.id}`, tag: t("pulse"), tone: "accent", text: t("pulseText", { title: tr.title, fit: best[1] }), href: `/b/${best[0]}/pulse` });
    }
    return out;
  }, [posts, brands, threads, trends, t]);
}

const toneClass = { warn: "text-warn", danger: "text-danger", muted: "text-muted", accent: "text-accent" } as const;

function Notifications() {
  const t = useTranslations("shell");
  const items = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const onClick = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("keydown", onKey); window.addEventListener("mousedown", onClick);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("mousedown", onClick); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} aria-controls="notif-panel" aria-label={t("notifications", { count: items.length })} onClick={() => setOpen((o) => !o)}
        className="relative grid size-11 cursor-pointer place-items-center rounded-r border border-line bg-transparent text-ink">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" /></svg>
        {items.length ? <span aria-hidden="true" className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-on">{items.length}</span> : null}
      </button>
      {open && (
        <div id="notif-panel" className="bd-pop absolute right-0 top-full z-40 mt-2 w-[min(380px,90vw)] overflow-hidden rounded-r border border-line bg-s1 shadow-2xl">
          <h2 className="m-0 border-b border-line px-4 py-3 text-base">{t("notificationsTitle", { count: items.length })}</h2>
          {items.length === 0 ? <p className="m-0 p-4 text-muted">{t("notifyEmpty")}</p> : (
            <ul className="m-0 max-h-[60vh] list-none overflow-y-auto p-0">
              {items.map((n) => (
                <li key={n.id} className="border-b border-line last:border-b-0">
                  <Link href={n.href} onClick={() => setOpen(false)} className="flex min-h-11 flex-col gap-0.5 px-4 py-3 no-underline hover:bg-s2">
                    <span className={cx("text-[11px] font-bold tracking-[0.06em]", toneClass[n.tone])}>{n.tag}</span>
                    <span className="text-[13px]">{n.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/settings#notify" onClick={() => setOpen(false)} className="flex min-h-11 items-center border-t border-line px-4 text-[13px] text-muted">{t("notifySettings")}</Link>
        </div>
      )}
    </div>
  );
}

/** Search across brands plus commands. Opens with Ctrl K (or ⌘ K) and with the search field in the top bar. */
function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("shell");
  const router = useRouter();
  const { posts, ideas, threads, trends, brands } = useData();
  const brand = useCurrentBrand();
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  const brandId = brand?.id ?? "legality";
  const groups = useMemo(() => {
    const m = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase());
    const name = (id: string) => brands.find((b) => b.id === id)?.name ?? "";
    const screens = NAV_GROUPS.flatMap(([, keys]) => keys).map((k) => ({ id: `s-${k}`, label: t(`nav.${k}`), meta: t("screen"), href: hrefFor(k, brandId) }));
    const list = [
      { key: "posts", items: posts.filter((p) => m(p.title)).map((p) => ({ id: p.id, label: p.title, meta: name(p.brandId), href: `/b/${p.brandId}/approvals` })) },
      { key: "ideas", items: ideas.filter((i) => m(i.title)).map((i) => ({ id: i.id, label: i.title, meta: name(i.brandId), href: `/b/${i.brandId}/ideas` })) },
      { key: "inbox", items: threads.filter((th) => m(th.text) || m(th.person)).map((th) => ({ id: th.id, label: th.text, meta: th.person, href: `/b/${th.brandId}/inbox` })) },
      { key: "pulse", items: trends.filter((tr) => m(tr.title)).map((tr) => ({ id: tr.id, label: tr.title, meta: tr.source, href: `/b/${brandId}/pulse` })) },
      { key: "screens", items: screens.filter((s) => m(s.label)) },
    ];
    return list.map((g) => ({ ...g, items: g.items.slice(0, q.trim() ? 5 : 2) })).filter((g) => g.items.length);
  }, [q, posts, ideas, threads, trends, brands, brandId, t]);
  if (!open) return null;
  const go = (href: string) => { onClose(); router.push(href); };
  return (
    <div className="fixed inset-0 z-50">
      <button type="button" aria-label={t("common.close")} onClick={onClose} className="bd-backdrop absolute inset-0 w-full cursor-default border-0 bg-black/55 p-0" />
      <div role="dialog" aria-modal="true" aria-label={t("search")} className="bd-pop absolute left-1/2 top-[10vh] flex max-h-[75vh] w-[min(640px,92vw)] -translate-x-1/2 flex-col overflow-hidden rounded-r border border-line bg-s1 shadow-2xl">
        <form onSubmit={(e) => { e.preventDefault(); const first = groups[0]?.items[0]; if (first) go(first.href); }} className="flex items-center gap-3 border-b border-line px-4 py-3">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-muted"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
          <label htmlFor="cmd-q" className="sr-only">{t("search")}</label>
          <input id="cmd-q" ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPlaceholder")} autoComplete="off"
            className="min-h-11 flex-1 border-0 bg-transparent font-[inherit] text-lg text-ink outline-none" />
          <button type="button" onClick={onClose} className="min-h-11 cursor-pointer rounded-rs border border-line bg-transparent px-2 text-xs text-muted">Esc</button>
        </form>
        <div className="overflow-y-auto py-2" aria-live="polite">
          {groups.length === 0 ? <p className="m-0 px-4 py-3 text-muted">{t("noResults")}</p> : groups.map((g) => (
            <section key={g.key} aria-label={t(`groupsSearch.${g.key}`)}>
              <h3 className="m-0 px-4 pb-1 pt-3 text-[11px] font-bold tracking-[0.1em] text-muted uppercase">{t(`groupsSearch.${g.key}`)}</h3>
              <ul className="m-0 list-none p-0">
                {g.items.map((it) => (
                  <li key={it.id}><button type="button" onClick={() => go(it.href)} className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 border-0 bg-transparent px-4 py-2 text-left text-ink hover:bg-s2 focus-visible:bg-s2">
                    <span className="truncate">{it.label}</span><span className="flex-none text-xs text-muted">{it.meta}</span></button></li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <p className="m-0 border-t border-line px-4 py-2 text-xs text-muted">{t("searchHint")}</p>
      </div>
    </div>
  );
}

function TopBar({ onSearch }: { onSearch: () => void }) {
  const t = useTranslations("shell");
  const brand = useCurrentBrand();
  const { session } = useSession();
  const initials = session.status === "ready" ? (session.user.email ?? "?").slice(0, 2).toUpperCase() : "HD";
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-line px-10 py-3.5 max-sm:px-4" data-noprint>
      <button type="button" onClick={onSearch} className="flex min-h-11 max-w-[540px] flex-[1_1_240px] cursor-pointer items-center gap-2.5 rounded-r border border-line bg-s1 px-3.5 text-left text-muted">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
        <span className="flex-1">{t("searchPlaceholder")}</span>
        <kbd className="rounded-rs border border-line px-1.5 text-[11px] font-[inherit] max-sm:hidden">Ctrl K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-2">
        <Link href={`/b/${brand?.id ?? "legality"}/studio`} className="inline-flex min-h-11 items-center gap-2 rounded-r bg-accent px-4 font-semibold text-on no-underline">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M12 5v14M5 12h14" /></svg>{t("create")}
        </Link>
        <Notifications />
        <Link href="/settings#shortcuts" aria-label={t("help")} className="grid size-11 place-items-center rounded-r border border-line font-bold text-ink no-underline">?</Link>
        <Link href="/settings" aria-label={t("account")} className="grid size-11 place-items-center rounded-full border border-line bg-s2 text-[13px] font-bold text-ink no-underline">{initials}</Link>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const brand = useCurrentBrand();
  const { dark } = useTheme();
  const brandId = brand?.id ?? "legality";
  const badges = useBadges(brandId);
  const [search, setSearch] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearch((s) => !s); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const isActive = (k: NavKey) => k === "home" ? pathname === "/" : k === "settings" ? pathname.startsWith("/settings") : pathname.startsWith(`/b/${brandId}/${k}`);
  return (
    <div className="flex min-h-screen flex-wrap">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-accent focus:p-3 focus:text-on">{t("skip")}</a>
      <nav aria-label={t("main")} className="box-border flex flex-[1_1_232px] flex-col gap-4 border-r border-line bg-s1 px-3.5 py-5 lg:max-w-[260px] max-sm:gap-2 max-sm:border-r-0 max-sm:border-b max-sm:px-4 max-sm:py-3">
        <Link href="/" className="flex min-h-11 items-center px-2.5" aria-label="Brand CD"><img src={`/brand/lockup-on-${dark ? "dark" : "light"}.svg`} alt="" className="block h-[30px] w-auto" /></Link>
        <BrandSwitcher />
        <ul className="m-0 flex list-none flex-col gap-px p-0 max-sm:flex-row max-sm:gap-1 max-sm:overflow-x-auto">
          {NAV_GROUPS.map(([group, keys]) => (
            <li key={group ?? "top"} className="contents">
              {group ? <span className="px-2.5 pb-1 pt-3 text-[11px] font-bold tracking-[0.1em] text-muted uppercase max-sm:hidden" aria-hidden="true">{t(`groups.${group}`)}</span> : null}
              <ul className="m-0 flex list-none flex-col gap-px p-0 max-sm:flex-row max-sm:gap-1" aria-label={group ? t(`groups.${group}`) : undefined}>
                {keys.map((k) => {
                  const active = isActive(k);
                  const badge = badges[k];
                  return (
                    <li key={k}><Link href={hrefFor(k, brandId)} aria-current={active ? "page" : undefined}
                      className={cx("flex min-h-11 items-center gap-2 whitespace-nowrap rounded-rs px-2.5 no-underline", active ? "bg-soft font-semibold text-ink" : "text-muted")}>
                      {t(`nav.${k}`)}
                      {badge ? <span className="ml-auto min-w-5 rounded-full bg-s2 px-1.5 text-center text-[11px] font-bold text-ink" aria-label={t("badge", { count: badge })}>{badge}</span> : null}
                    </Link></li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
        <div className="mt-auto flex flex-col gap-2 border-t border-line px-2.5 py-3 max-sm:hidden">
          <LocaleSwitch />
          <SignOut />
        </div>
      </nav>
      <div className="flex min-w-0 flex-[999_1_560px] flex-col">
        <TopBar onSearch={() => setSearch(true)} />
        <div className="relative flex-1">
          <RouteWipe routeKey={pathname} />
          <main id="main" key={pathname} className="bd-enter bd-route box-border flex min-w-0 flex-col gap-6 px-10 pb-12 pt-8 max-sm:px-4">{children}</main>
        </div>
      </div>
      <CommandPalette key={search ? "open" : "closed"} open={search} onClose={() => setSearch(false)} />
    </div>
  );
}
