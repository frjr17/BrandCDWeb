"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { checkText, detectClaims, type Brand } from "@brandcd/domain";
import { deriveTheme, toCssVars, type BrandKitInput } from "@brandcd/tokens";
import { useCurrentBrand, useData } from "@/lib/providers";
import { shorten } from "@/lib/carousel";
import { Button, Card, Chip, Input, Label, LinkButton, PageHeader, Pill, Textarea, cx } from "@/components/ui";

type Variant = "es" | "en";
type Slide = { id: number; seed?: number; photo?: boolean; en: boolean; ov: Record<Variant, { myth?: string; fact?: string }> };
const SEEDS = [1, 2, 3, 4, 5, 6, 7];
const initial = (): Slide[] => SEEDS.map((n) => ({ id: n, seed: n, en: false, ov: { es: {}, en: {} } }));

/** Applies the brand kit's tokens as CSS variables so everything inside is drawn from the kit. */
function BrandScope({ theme, className, children }: { theme: BrandKitInput; className?: string; children?: ReactNode }) {
  const style = useMemo(() => toCssVars(deriveTheme(theme).tokens) as CSSProperties, [theme]);
  return <div style={style} className={className}>{children}</div>;
}

export function CarouselScreen() {
  const t = useTranslations("carousel");
  const params = useParams<{ brand?: string }>();
  const { brands } = useData();
  const current = useCurrentBrand();
  const brand = (current ?? brands.find((b) => b.id === "legality") ?? brands[0]) as Brand;
  const brandId = params?.brand ?? brand.id;
  const [slides, setSlides] = useState<Slide[]>(initial);
  const [sel, setSel] = useState(2);
  const [nextId, setNextId] = useState(8);
  const [requested, setRequested] = useState<number[]>([]);
  const [status, setStatus] = useState("");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const say = (msg: string, clearAfter?: number) => {
    window.clearTimeout(timer.current);
    setStatus(msg);
    if (clearAfter) timer.current = window.setTimeout(() => setStatus(""), clearAfter);
  };

  const index = Math.max(0, slides.findIndex((s) => s.id === sel));
  const slide = (slides[index] ?? slides[0]) as Slide;
  const n = index + 1;
  const variant: Variant = slide.en ? "en" : "es";
  const textOf = (s: Slide) => {
    const v: Variant = s.en ? "en" : "es";
    const seed = (k: "myth" | "fact") => (s.seed ? t(`slides.${s.seed}.${s.en ? `${k}En` : k}` as never) : "");
    return { myth: s.ov[v].myth ?? seed("myth"), fact: s.ov[v].fact ?? seed("fact") };
  };
  const labels = (s: Slide) => (s.seed ? { top: t(`slides.${s.seed}.label` as never), factLabel: t(`slides.${s.seed}.factLabel` as never) } : { top: t("photoLabel"), factLabel: t("fact").toUpperCase() });
  const { myth, fact } = textOf(slide);
  const footer = brand.kit.requiredNotes[0] ?? "";

  const patch = (id: number, fn: (s: Slide) => Slide) => setSlides((all) => all.map((s) => (s.id === id ? fn(s) : s)));
  const edit = (k: "myth" | "fact", value: string) => patch(slide.id, (s) => ({ ...s, ov: { ...s.ov, [variant]: { ...s.ov[variant], [k]: value } } }));

  const checks = useMemo(() => {
    const text = `${myth}\n${fact}\n${footer}`;
    return checkText(brand, text, { claimHints: detectClaims(text) });
  }, [brand, myth, fact, footer]);
  const claims = checks.filter((c) => c.kind === "claim");
  const fixes = checks.filter((c) => c.severity === "fix");
  const isRequested = requested.includes(slide.id);

  const renderSlide = (s: Slide) => {
    const tx = textOf(s);
    const lb = labels(s);
    return (
      <div className="flex h-full flex-col bg-s1 font-[family-name:var(--bd-body)] text-ink" style={{ padding: "10% 9%", gap: "3.75cqw" }}>
        <span className="font-medium text-muted" style={{ fontSize: "2.5cqw", letterSpacing: "0.4em" }}>{lb.top}</span>
        {s.photo ? (
          <span className="grid flex-1 place-items-center border border-line bg-s2 text-muted" style={{ fontSize: "3cqw" }}>{t("photo")}</span>
        ) : (
          <span className="font-display font-[family-name:var(--bd-display)]" style={{ fontSize: "9.2cqw", lineHeight: 1.08 }}>{tx.myth}</span>
        )}
        {!s.photo && <span className="h-px w-[12cqw] bg-ink opacity-70" aria-hidden="true" />}
        {s.photo && <span className="font-display font-[family-name:var(--bd-display)]" style={{ fontSize: "6cqw", lineHeight: 1.1 }}>{tx.myth}</span>}
        <span className="font-medium text-accent" style={{ fontSize: "2.5cqw", letterSpacing: "0.4em" }}>{lb.factLabel}</span>
        <span style={{ fontSize: "3.55cqw", lineHeight: 1.55 }}>{tx.fact}</span>
        <span className="mt-auto text-muted" style={{ fontSize: "2.3cqw" }}>{footer}</span>
      </div>
    );
  };

  const actions: [string, () => void][] = [
    [t("shorter"), () => { edit("fact", shorten(fact)); say(t("shortened")); }],
    [slide.en ? t("spanish") : t("english"), () => { patch(slide.id, (s) => ({ ...s, en: !s.en })); say(t(slide.en ? "englishOff" : "englishOn", { n })); }],
    [t("addPhoto"), () => {
      setSlides((all) => [...all, { id: nextId, photo: true, en: false, ov: { es: {}, en: {} } }]);
      setSel(nextId); setNextId(nextId + 1); say(t("photoAdded", { n: slides.length + 1 }));
    }],
    [t("applyAll"), () => say(t("applied", { count: slides.length }), 3000)],
  ];

  return (
    <>
      <PageHeader kicker={t("kicker", { count: slides.length })} title={t("title")}>
        <LinkButton href={`/b/${brandId}/publish`} variant="primary">{t("send")}</LinkButton>
      </PageHeader>

      <div className="flex flex-wrap items-start gap-6">
        <BrandScope theme={brand.theme} className="contents">
          <section aria-label={t("strip")} className="flex w-full flex-row flex-wrap gap-2.5 text-[11px] text-muted lg:w-[120px] lg:flex-none lg:flex-col">
            {slides.map((s, i) => (
              <button key={s.id} type="button" aria-label={t("slideAria", { n: i + 1 })} aria-current={s.id === sel ? "true" : undefined} onClick={() => setSel(s.id)}
                className={cx("flex min-h-11 min-w-11 items-center gap-2 bg-transparent p-0 text-left text-[11px]", s.id === sel ? "text-ink" : "text-muted")}>
                <span aria-hidden="true">{i + 1}</span>
                <span aria-hidden="true" className={cx("block aspect-[4/5] w-[84px] border", i === 0 ? "border-line bg-bg" : "border-transparent bg-s1", s.id === sel && "outline outline-2 outline-offset-2 outline-[var(--bd-accent)]")} />
              </button>
            ))}
          </section>

          <section aria-label={t("slideN", { n })} className="flex min-w-0 flex-[2_1_440px] flex-col items-center gap-2.5">
            <div className="@container aspect-[4/5] w-full max-w-[480px] overflow-hidden rounded-r border border-line">{renderSlide(slide)}</div>
            <div className="flex max-w-[480px] flex-col items-center gap-2 text-center" aria-live="polite">
              {claims.length > 0 ? (
                <>
                  <Pill tone="accent" className="!bg-soft !text-accent">{t("claimTag")}: {t("claimNeeds")}</Pill>
                  <Button disabled={isRequested} onClick={() => { setRequested((r) => [...r, slide.id]); say(t("requested", { n })); }}>
                    {isRequested ? t("requested", { n }) : t("askApprover")}
                  </Button>
                </>
              ) : (
                <span className="text-xs text-muted">{t("noClaim")}</span>
              )}
              {fixes.length > 0 && (
                <ul aria-label={t("fixes")} className="m-0 flex list-none flex-col gap-1 p-0 text-xs text-warn">
                  {fixes.map((c) => <li key={c.id}>{c.title}. {c.detail}</li>)}
                </ul>
              )}
            </div>
          </section>
        </BrandScope>

        <Card as="section" aria-label={t("edit")} className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 p-[18px]">
          <h2 className="m-0 text-base">{t("slideN", { n })}</h2>
          <Label htmlFor="hl" className="text-[13px]">{t("myth")}</Label>
          <Input id="hl" value={myth} onChange={(e) => edit("myth", e.target.value)} />
          <Label htmlFor="bd" className="text-[13px]">{t("fact")}</Label>
          <Textarea id="bd" rows={3} value={fact} onChange={(e) => edit("fact", e.target.value)} className="resize-none" />
          <div className="flex justify-between gap-2 text-[13px]"><span className="text-muted">{t("template")}</span><span className="text-right">{t("templateValue")}</span></div>
          <div className="flex justify-between gap-2 text-[13px]"><span className="text-muted">{t("background")}</span><span className="text-right">{t("backgroundValue")}</span></div>
          <span className="text-[13px] text-muted">{t("ask")}</span>
          <div className="flex flex-wrap gap-1.5">
            {actions.map(([label, run]) => <Chip key={label} className="text-ink" onClick={run}>{label}</Chip>)}
          </div>
          <p role="status" aria-live="polite" className="m-0 min-h-5 text-xs text-accent">{status}</p>
        </Card>
      </div>
    </>
  );
}
