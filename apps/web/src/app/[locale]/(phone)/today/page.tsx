import { setRequestLocale } from "next-intl/server";
import { AuthGate } from "@/components/auth-gate";
import { TodayScreen } from "@/screens/today";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <AuthGate><TodayScreen /></AuthGate>;
}
