import { setRequestLocale } from "next-intl/server";
import { InsightsScreen } from "@/screens/insights";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <InsightsScreen />;
}
