import { setRequestLocale } from "next-intl/server";
import { RecordScreen } from "@/screens/record";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <RecordScreen />;
}
