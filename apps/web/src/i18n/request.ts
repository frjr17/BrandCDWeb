import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing } from "./routing";
import es from "./generated/es.json";
import en from "./generated/en.json";

const all = { es, en } as const;
export default getRequestConfig(async ({ requestLocale }) => {
  const r = await requestLocale;
  const locale = hasLocale(routing.locales, r) ? r : routing.defaultLocale;
  return { locale, messages: all[locale] };
});
