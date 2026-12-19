import { setRequestLocale } from "next-intl/server";
import { IdeasScreen } from "@/screens/ideas";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <IdeasScreen />;
}
