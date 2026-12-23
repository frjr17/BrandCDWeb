import { setRequestLocale } from "next-intl/server";
import { ApprovalsScreen } from "@/screens/approvals";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <ApprovalsScreen />;
}
