import { setRequestLocale } from "next-intl/server";
import { LoginScreen } from "@/screens/login";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <LoginScreen />;
}
