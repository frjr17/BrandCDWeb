"use client";
import { useTranslations } from "next-intl";
import { useData } from "@/lib/providers";
import { PageHeader } from "@/components/ui";
import { AiWorking, ComplianceCheck, ConnectionError, NewBrandEmpty, type AiStep } from "@/components/states";

export function StatesScreen() {
  const t = useTranslations("states");
  const { brands, ideas } = useData();
  const aldia = brands.find((b) => b.id === "aldia");
  const legality = brands.find((b) => b.id === "legality");
  const idea = ideas.find((i) => i.id === "i1");
  const steps: AiStep[] = [
    { label: t("working.s1"), status: "done" }, { label: t("working.s2"), status: "done" },
    { label: t("working.s3"), status: "working" }, { label: t("working.s4"), status: "next" },
  ];
  const caption = "¡Agende hoy! Mito 1: “Necesito tener 65 años.” Realidad: no hay una edad mínima. La disponibilidad depende de la normativa vigente y de cada caso.";
  return (
    <>
      <PageHeader kicker={t("kicker")} title={t("title")} />
      <div className="flex flex-wrap gap-5">
        {aldia && <NewBrandEmpty brand={aldia} />}
        <AiWorking title={idea?.title ?? "Visa de Pensionado: 3 mitos"} steps={steps} />
        {aldia && <ConnectionError brand={aldia} network="instagram" />}
        {legality && <ComplianceCheck brand={legality} post="Mito / Realidad" caption={caption} claims={[t("check.claimTitle")]} />}
      </div>
    </>
  );
}
