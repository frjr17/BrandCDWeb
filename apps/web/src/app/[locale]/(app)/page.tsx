import { setRequestLocale } from "next-intl/server";
import { HomeScreen } from "@/screens/home";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <HomeScreen />;
}
