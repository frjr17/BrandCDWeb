import { setRequestLocale } from "next-intl/server";
import { CalendarScreen } from "@/screens/calendar";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <CalendarScreen />;
}
