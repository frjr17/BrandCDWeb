import { setRequestLocale } from "next-intl/server";
import { StatesScreen } from "@/screens/states";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <StatesScreen />;
}
