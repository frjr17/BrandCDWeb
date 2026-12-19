import { setRequestLocale } from "next-intl/server";
import { PlanScreen } from "@/screens/plan";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <PlanScreen />;
}
