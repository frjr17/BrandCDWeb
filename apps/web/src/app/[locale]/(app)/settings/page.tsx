import { setRequestLocale } from "next-intl/server";
import { SettingsScreen } from "@/screens/settings";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <SettingsScreen />;
}
