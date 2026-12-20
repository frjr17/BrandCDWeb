"use client";
import { useState, type ReactNode } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { useData, useCurrentBrand, useTheme } from "@/lib/providers";
import { useSession } from "@/lib/auth";
import { NETWORKS } from "@brandcd/domain";
import { cx } from "./ui";

const NAV = ["home", "pulse", "ideas", "plan", "studio", "calendar", "inbox", "insights", "brand-kit"] as const;
export const SHORT: Record<string, string> = { instagram: "IG", tiktok: "TT", linkedin: "LI", facebook: "FB" };

export function hrefFor(key: (typeof NAV)[number], brandId: string) {
  return key === "home" ? "/" : `/b/${brandId}/${key}`;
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
    <div className="relative">
      <button type="button" aria-expanded={open} aria-controls="brand-menu" onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-r border border-line bg-s2 p-2.5 text-left text-ink">
        <span className="grid size-8 flex-none place-items-center rounded-rs border border-line bg-bg text-xs font-bold text-accent">{brand?.initials ?? "ALL"}</span>
        <span className="flex min-w-0 flex-1 flex-col"><span className="font-semibold">{label}</span><span className="text-xs text-muted">{t("switchBrand")}</span></span>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="m7 10 5-5 5 5M7 14l5 5 5-5" /></svg>
      </button>
      {open && (
        <ul id="brand-menu" className="absolute inset-x-0 top-full z-20 mt-1 m-0 list-none rounded-r border border-line bg-s2 p-1">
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

export function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const brand = useCurrentBrand();
  const { dark } = useTheme();
  const brandId = brand?.id ?? "legality";
  return (
    <div className="flex min-h-screen flex-wrap">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-accent focus:p-3 focus:text-on">{t("skip")}</a>
      <nav aria-label={t("main")} className="box-border flex flex-[1_1_232px] flex-col gap-5 border-r border-line bg-s1 px-4 py-6 lg:max-w-[260px]">
        <Link href="/" className="flex min-h-11 items-center px-2.5" aria-label="Brand CD"><img src={`/brand/lockup-on-${dark ? "dark" : "light"}.svg`} alt="" className="block h-[30px] w-auto" /></Link>
        <BrandSwitcher />
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          {NAV.map((k) => {
            const href = hrefFor(k, brandId);
            const active = k === "home" ? pathname === "/" : pathname.startsWith(`/b/${brandId}/${k}`);
            return (
              <li key={k}><Link href={href} aria-current={active ? "page" : undefined}
                className={cx("flex min-h-11 items-center rounded-rs px-2.5 no-underline", active ? "bg-soft font-semibold text-ink" : "text-muted")}>{t(`nav.${k}`)}</Link></li>
            );
          })}
        </ul>
        <div className="mt-auto flex flex-col gap-2 border-t border-line px-2.5 py-3">
          {brand ? (<>
            <span className="text-xs text-muted">{t("connected")}</span>
            <div className="flex gap-1.5 text-[11px] font-bold">
              {NETWORKS.map((n) => (
                <span key={n} title={n} className={cx("rounded-rs border px-2 py-1", brand.expired.includes(n) ? "border-danger text-danger" : brand.connected.includes(n) ? "border-line" : "border-line opacity-40")}>{SHORT[n]}</span>
              ))}
            </div>
          </>) : null}
          <LocaleSwitch />
          <SignOut />
        </div>
      </nav>
      <main id="main" className="box-border flex min-w-0 flex-[999_1_560px] flex-col gap-6 px-10 pb-12 pt-8 max-sm:px-4">{children}</main>
    </div>
  );
}
