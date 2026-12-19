"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { Brand, Network } from "@brandcd/domain";
import { useData, useRepo } from "@/lib/providers";
import { Button, Card, LinkButton } from "@/components/ui";

/**
 * Expired-connection banner. "Reconnect" moves the network from `expired` to `connected`
 * on the repo brand and sets the brand's on-hold posts from on_hold to scheduled.
 */
export function ConnectionError({ brand, network }: { brand: Brand; network?: Network }) {
  const t = useTranslations("states");
  const repo = useRepo();
  const { posts } = useData();
  const net = useRef<Network | undefined>(network ?? brand.expired[0]);
  const [resumed, setResumed] = useState<number | null>(null);
  const current = network ?? net.current ?? brand.expired[0];
  const held = posts.filter((p) => p.brandId === brand.id && p.state === "on_hold");
  if (!current) return null;
  const name = t(`networks.${current}`);
  const reconnect = () => {
    const ids = held.map((p) => p.id);
    // TODO(P5): real OAuth reconnect through the publishing adapter.
    repo.updateBrand(brand.id, { expired: brand.expired.filter((n) => n !== current), connected: brand.connected.includes(current) ? brand.connected : [...brand.connected, current] });
    ids.forEach((id) => repo.setPostState(id, "scheduled"));
    setResumed(ids.length);
  };
  if (resumed !== null) {
    return (
      <Card as="section" aria-label={t("error.okTag")} className="flex min-w-0 flex-[1_1_440px] flex-col gap-3.5 border-ok p-[22px]">
        <span className="text-[11px] font-bold tracking-[0.08em] text-ok">{t("error.okTag")}</span>
        <h2 className="m-0 text-xl">{t("error.okTitle", { brand: brand.name, network: name })}</h2>
        <p aria-live="polite" className="m-0 text-sm text-muted">{t("error.okBody", { count: resumed })}</p>
        <div><LinkButton href={`/b/${brand.id}/calendar`}>{t("error.seePosts")}</LinkButton></div>
      </Card>
    );
  }
  return (
    <section aria-label={t("error.tag")} className="flex min-w-0 flex-[1_1_440px] flex-col gap-3.5 rounded-r border border-danger bg-s1 p-[22px]">
      <span className="text-[11px] font-bold tracking-[0.08em] text-danger">{t("error.tag")}</span>
      <h2 className="m-0 text-xl">{t("error.titleGeneric", { brand: brand.name, network: name })}</h2>
      <p className="m-0 text-sm text-muted">{t("error.body", { count: held.length })}</p>
      <div className="flex flex-wrap gap-2.5">
        <Button variant="solid" onClick={reconnect}>{t("error.reconnect", { network: name })}</Button>
        <LinkButton href={`/b/${brand.id}/calendar`}>{t("error.seePosts")}</LinkButton>
      </div>
    </section>
  );
}
