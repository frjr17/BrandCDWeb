import { setRequestLocale } from "next-intl/server";
import { LibraryScreen } from "@/screens/library";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <LibraryScreen />;
}
