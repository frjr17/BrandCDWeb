export const BRAND_ROUTES = ["ideas", "pulse", "plan", "studio", "carousel", "approvals", "library", "calendar", "publish", "inbox", "insights", "reports", "brand-kit", "states"] as const;
export const BRANDS = ["legality", "aldia", "pocketledger"] as const;
export const locales = ["es", "en"] as const;
export const desktopPaths = (locale: string) => [`/${locale}`, `/${locale}/settings`, ...BRAND_ROUTES.map((r) => `/${locale}/b/legality/${r}`)];
