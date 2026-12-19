export const BRAND_ROUTES = ["ideas", "pulse", "plan", "studio", "carousel", "calendar", "publish", "inbox", "insights", "brand-kit", "states"] as const;
export const BRANDS = ["legality", "aldia", "pocketledger"] as const;
export const locales = ["es", "en"] as const;
export const desktopPaths = (locale: string) => [`/${locale}`, ...BRAND_ROUTES.map((r) => `/${locale}/b/legality/${r}`)];
