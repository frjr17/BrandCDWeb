"use client";
import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { LIBRARY, type AssetKind } from "@brandcd/domain";
import { Button, Chip, Input, Label, LinkButton, PageHeader, cx } from "@/components/ui";
import { Reveal } from "@/components/motion";
import { useCurrentBrand, useData } from "@/lib/providers";

const KINDS: (AssetKind | "all")[] = ["all", "video", "photo", "logo", "template", "music"];
const tint: Record<AssetKind, string> = { video: "bg-s2", photo: "bg-s2", logo: "bg-bg", template: "bg-bg", music: "bg-s2" };

export function LibraryScreen() {
  const t = useTranslations("library");
  const f = useFormatter();
  const brand = useCurrentBrand();
  const { today } = useData();
  const [kind, setKind] = useState<AssetKind | "all">("all");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState("a1");
  const [status, setStatus] = useState("");
  const assets = useMemo(() => LIBRARY.filter((a) => a.brandId === brand?.id), [brand?.id]);
  const shown = assets.filter((a) => (kind === "all" || a.kind === kind) && (!q.trim() || `${a.name} ${a.tags.join(" ")}`.toLowerCase().includes(q.trim().toLowerCase())));
  if (!brand) return null;
  const current = assets.find((a) => a.id === sel) ?? assets[0];
  const expiringSoon = (iso?: string) => !!iso && new Date(iso).getTime() - new Date(`${today}T12:00:00`).getTime() < 45 * 86400000;
  const rightsText = (a: (typeof assets)[number]) => a.rights === "licensed" && a.expires
    ? t("licensedUntil", { date: f.dateTime(new Date(`${a.expires}T12:00:00`), { month: "short", day: "numeric", year: "numeric" }) })
    : t(`rights.${a.rights}`);

  return (
    <>
      <PageHeader kicker={t("kicker", { brand: brand.name, count: assets.length })} title={t("title")}>
        <Button onClick={() => setStatus(t("importNote"))}>{t("importDrive")}</Button>
        <Button variant="primary" onClick={() => setStatus(t("uploadNote"))}>{t("upload")}</Button>
      </PageHeader>
      <p className="m-0 text-xs text-muted" aria-live="polite">{status}</p>

      {assets.length === 0 ? (
        <Reveal className="flex flex-col items-start gap-3 rounded-r border border-dashed border-line p-6">
          <h2 className="m-0 text-base">{t("emptyTitle")}</h2>
          <p className="m-0 text-muted">{t("emptyBody")}</p>
          <Button variant="primary" onClick={() => setStatus(t("uploadNote"))}>{t("upload")}</Button>
        </Reveal>
      ) : (
        <div className="flex flex-wrap items-start gap-5">
          <div className="flex min-w-0 flex-[3_1_520px] flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("type")}>
              {KINDS.map((k) => <Chip key={k} active={kind === k} onClick={() => setKind(k)}>{t(`kinds.${k}`)}</Chip>)}
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="lib-q">{t("searchLabel")}</Label>
              <Input id="lib-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPlaceholder")} />
            </div>
            <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 p-0" aria-live="polite">
              {shown.map((a, i) => (
                <li key={a.id}>
                  <Reveal index={i} minH={220}>
                    <button type="button" onClick={() => setSel(a.id)} aria-pressed={current?.id === a.id}
                      className={cx("flex w-full cursor-pointer flex-col gap-1.5 rounded-r border bg-s1 p-2 text-left text-ink", current?.id === a.id ? "border-2 border-accent" : "border-line")}>
                      <span className={cx("grid aspect-[4/5] place-items-center rounded-rs text-xs text-muted", tint[a.kind])}>{t(`kinds.${a.kind}`)}{a.length ? ` · ${a.length}` : ""}</span>
                      <strong className="text-[13px]">{a.name}</strong>
                      <span className={cx("text-xs", expiringSoon(a.expires) ? "text-warn" : "text-muted")}>{rightsText(a)}</span>
                    </button>
                  </Reveal>
                </li>
              ))}
            </ul>
            {shown.length === 0 ? <p className="m-0 text-muted">{t("noMatch")}</p> : null}
          </div>

          {current ? (
            <Reveal index={2} as="section" label={t("details")} className="flex min-w-0 flex-[1_1_260px] flex-col gap-2.5 rounded-r border border-line bg-s1 p-4 text-[13px]">
              <h2 className="m-0 text-base">{current.name}</h2>
              <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2">
                <dt className="text-muted">{t("fields.type")}</dt><dd className="m-0 text-right">{t(`kinds.${current.kind}`)}{current.length ? ` · ${current.length}` : ""}</dd>
                <dt className="text-muted">{t("fields.rights")}</dt><dd className={cx("m-0 text-right", expiringSoon(current.expires) ? "text-warn" : "")}>{rightsText(current)}</dd>
                <dt className="text-muted">{t("fields.person")}</dt><dd className={cx("m-0 text-right", current.consent ? "text-ok" : "")}>{current.consent ? t("consentYes") : t("consentNone")}</dd>
                <dt className="text-muted">{t("fields.used")}</dt><dd className="m-0 text-right">{t("usedIn", { count: current.usedIn })}</dd>
                <dt className="text-muted">{t("fields.tags")}</dt><dd className="m-0 text-right">{current.tags.join(", ")}</dd>
                <dt className="text-muted">{t("fields.source")}</dt><dd className="m-0 text-right">{t(`sources.${current.source}`)}</dd>
              </dl>
              <div className="mt-1 flex flex-wrap gap-2">
                <LinkButton variant="solid" className="flex-1" href={`/b/${brand.id}/studio`}>{t("useInStudio")}</LinkButton>
                <Button className="flex-1" onClick={() => setStatus(t("downloadNote", { name: current.name }))}>{t("download")}</Button>
              </div>
            </Reveal>
          ) : null}
        </div>
      )}
    </>
  );
}
