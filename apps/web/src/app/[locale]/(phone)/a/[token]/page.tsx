import { setRequestLocale } from "next-intl/server";
import { ApproveEntry } from "@/screens/approve-live";
export default async function Page({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  return <ApproveEntry token={token} />;
}
