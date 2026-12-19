import { setRequestLocale } from "next-intl/server";
import { InboxScreen } from "@/screens/inbox";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <InboxScreen />;
}
