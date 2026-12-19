import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { PublishScreen } from "@/screens/publish";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <Suspense><PublishScreen /></Suspense>;
}
