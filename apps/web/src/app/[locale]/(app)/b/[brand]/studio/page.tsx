import { setRequestLocale } from "next-intl/server";
import { StudioScreen } from "@/screens/studio";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <StudioScreen />;
}
