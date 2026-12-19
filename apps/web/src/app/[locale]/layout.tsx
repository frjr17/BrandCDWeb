import { NextIntlClientProvider, hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import "../globals.css";
import { routing } from "@/i18n/routing";
import { PwaRegister } from "@/components/pwa";
import { AuthProvider } from "@/lib/auth";
import { RepoProvider, ThemeScope } from "@/lib/providers";

export const metadata: Metadata = { title: { default: "Brand CD", template: "%s · Brand CD" }, description: "AI social media studio for agencies", manifest: "/manifest.webmanifest", icons: { icon: "/brand/app-icon.svg", apple: "/icons/apple-touch-icon.png" } };
export const viewport: Viewport = { themeColor: "#0B0B0C", width: "device-width", initialScale: 1 };
export function generateStaticParams() { return routing.locales.map((locale) => ({ locale })); }
export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider>
          <PwaRegister />
          <AuthProvider><RepoProvider><ThemeScope>{children}</ThemeScope></RepoProvider></AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
