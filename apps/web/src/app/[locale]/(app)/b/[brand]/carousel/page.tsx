import { setRequestLocale } from "next-intl/server";
import { CarouselScreen } from "@/screens/carousel";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <CarouselScreen />;
}
