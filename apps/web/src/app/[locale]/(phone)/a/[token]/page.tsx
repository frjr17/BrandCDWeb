import { setRequestLocale } from "next-intl/server";
import { ApproveScreen } from "@/screens/approve";
export default async function Page({ params }: { params: Promise<{ locale: string; token: string }> }) {
  setRequestLocale((await params).locale);
  return <ApproveScreen />;
}
