"use client";
import { useRef, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { deriveTheme } from "@brandcd/tokens";
import type { Rule } from "@brandcd/domain";
import { Link } from "@/i18n/navigation";
import { useAi } from "@/lib/ai-client";
import { mergeKit, toBase64, type ExtractedKit } from "@/lib/kit-merge";
import { useCurrentBrand, useRepo, useWorkspace } from "@/lib/providers";
import { Button, Card, Input, Label, PageHeader, cx } from "@/components/ui";

const GROUPS = [
  { kind: "always", tone: "text-ok" },
  { kind: "never", tone: "text-danger" },
  { kind: "required", tone: "text-accent" },
] as const;

function Panel({ id, title, children, action }: { id: string; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Card as="section" aria-labelledby={id} className="flex flex-col gap-3 p-[18px]">
      <div className="flex items-center justify-between gap-3"><h2 id={id} className="m-0 text-base">{title}</h2>{action}</div>
      {children}
    </Card>
  );
}
const Empty = ({ children }: { children: React.ReactNode }) => <p className="m-0 text-sm text-muted">{children}</p>;

export function BrandKitScreen() {
  const t = useTranslations("brandkit");
  const brand = useCurrentBrand();
  const repo = useRepo();
  const { look, setLook } = useWorkspace();
  const fileRef = useRef<HTMLInputElement>(null);
  const ai = useAi();
  const [status, setStatus] = useState<{ kind: "reading" | "found" | "reread" | "failed"; file?: string; error?: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<Rule["kind"]>("always");
  const [text, setText] = useState("");
  const [added, setAdded] = useState(false);
  if (!brand) return null;
  const { kit } = brand;
  const warnings = deriveTheme(brand.theme).warnings;

  // Signed in: the server reads the guide with the AI and returns a kit that we MERGE into the current one
  // (new colors, fonts and rules are added, nothing is removed). Demo mode keeps the canned result.
  const onFile = async (file?: File) => {
    if (!file) return;
    setStatus({ kind: "reading", file: file.name });
    if (!ai.live) { window.setTimeout(() => setStatus({ kind: "found", file: file.name }), 1500); return; }
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    const isText = file.type.startsWith("text/") || /\.(md|txt)$/i.test(file.name);
    if (!isPdf && !isText) { setStatus({ kind: "failed", file: file.name, error: "unsupported" }); return; }
    const body: Record<string, unknown> = { brandId: brand.id, brandName: brand.name };
    if (isPdf) body.pdfBase64 = await toBase64(file); else body.text = await file.text();
    const r = await ai.call<{ kit: ExtractedKit | null; error?: string }>("brand-kit", body);
    if (!r || !r.ok || !r.result.kit) { setStatus({ kind: "failed", file: file.name, error: r && !r.ok ? r.error : "empty" }); return; }
    repo.updateBrand(brand.id, { kit: mergeKit(kit, r.result.kit) });
    setStatus({ kind: "found", file: file.name });
  };
  const readAgain = () => {
    setStatus({ kind: "reading" });
    window.setTimeout(() => setStatus({ kind: "reread" }), 1200);
  };
  const submitRule = (e: FormEvent) => {
    e.preventDefault();
    const v = text.trim();
    if (!v) return;
    repo.updateBrand(brand.id, { kit: { ...kit, rules: [...kit.rules, { kind, text: v }] } });
    setText(""); setAdding(false); setAdded(true);
  };
  const statusText = status
    ? status.kind === "reading" ? (status.file ? t("reading", { file: status.file }) : t("readingAgain"))
      : status.kind === "found" ? t("found", { file: status.file ?? "", colors: kit.colors.length, fonts: kit.fonts.length })
        : status.kind === "failed" ? t(status.error === "unsupported" ? "failedType" : status.error === "budget-exceeded" ? "failedBudget" : "failed")
          : t("reread")
    : null;

  return (
    <>
      <PageHeader kicker={t("kicker", { brand: brand.name })} title={t("title")}>
        <button type="button" role="switch" aria-checked={look} onClick={() => setLook(!look)} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border border-line bg-transparent px-3 text-[13px] text-ink">
          <span aria-hidden className={cx("relative h-5 w-[34px] rounded-full", look ? "bg-accent" : "bg-s2 border border-line")}>
            <span className={cx("absolute top-0.5 size-4 rounded-full", look ? "right-0.5 bg-on" : "left-0.5 bg-muted")} />
          </span>
          {t("lookLabel")} <span className="text-muted">· {look ? t("lookOn") : t("lookOff")}</span>
        </button>
        <Button variant="primary" onClick={() => fileRef.current?.click()}>{t("upload")}</Button>
        <input ref={fileRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.md,.txt,.doc,.docx" className="sr-only" tabIndex={-1} aria-label={t("upload")} onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
      </PageHeader>

      <Card as="section" aria-label={t("sourceAria")} className="flex flex-wrap items-center gap-3.5">
        <span aria-hidden className="grid h-12 w-10 flex-none place-items-center rounded-rs border border-line bg-s2 text-[10px] font-bold text-muted">PDF</span>
        <span className="flex min-w-[240px] flex-[1_1_300px] flex-col">
          <span className="font-semibold">{kit.source}</span>
          <span className="text-[13px] text-muted">
            {kit.colors.length + kit.fonts.length + kit.logos.length + kit.rules.length === 0 ? t("sourceEmpty") : t("sourceBody", { colors: kit.colors.length, fonts: kit.fonts.length, logos: kit.logos.length, rules: kit.rules.length })}
          </span>
          <span aria-live="polite" className="text-[13px] text-accent">{statusText}</span>
        </span>
        <Button onClick={readAgain} disabled={status?.kind === "reading"}>{t("readAgain")}</Button>
      </Card>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
          <Panel id="kit-colors" title={t("colors")}>
            {kit.colors.length === 0 ? <Empty>{t("emptyColors")}</Empty> : (
              <ul className="m-0 flex list-none flex-wrap gap-3 p-0 text-xs">
                {kit.colors.map((c) => (
                  <li key={c.name} className="flex min-w-[90px] flex-[1_1_90px] flex-col gap-1.5">
                    <span aria-hidden className="h-16 rounded-rs border border-line" style={{ background: c.hex }} />
                    <strong>{c.name}</strong>
                    <span className="text-muted">{c.hex} · {c.note}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel id="kit-type" title={t("type")}>
            {kit.fonts.length === 0 ? <Empty>{t("emptyFonts")}</Empty> : kit.fonts.map((f, i) => (
              <div key={f.family} className={cx("flex items-baseline justify-between gap-3", i < kit.fonts.length - 1 && "border-b border-line pb-3")}>
                <span className={i === 0 ? "text-[34px]" : "text-lg font-bold"} style={{ fontFamily: `'${f.family}', ${i === 0 ? "Georgia, serif" : "Arial, sans-serif"}` }}>{i === 0 ? brand.name : t("specimen")}</span>
                <span className="text-xs text-muted">{f.family} · {f.use}</span>
              </div>
            ))}
          </Panel>
          <Panel id="kit-logos" title={t("logos")}>
            {kit.logos.length === 0 ? <Empty>{t("emptyLogos")}</Empty> : (
              <ul className="m-0 flex list-none flex-wrap gap-3 p-0">
                {kit.logos.map((l) => (
                  <li key={l.label} aria-label={`${t("logoSlot")}: ${l.label}`} className="grid h-[90px] min-w-[110px] flex-[1_1_110px] place-items-center rounded-rs border border-dashed border-line bg-s2 text-xs text-muted">{l.label}</li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
          <Panel id="kit-voice" title={t("voice")}>
            {kit.rules.length === 0 && <Empty>{t("emptyRules")}</Empty>}
            <div className="flex flex-col gap-2 text-[13px]">
              {GROUPS.map((g) => {
                const list = kit.rules.filter((r) => r.kind === g.kind);
                if (!list.length) return null;
                return (
                  <div key={g.kind} className="flex flex-col gap-2">
                    <h3 className={cx("m-0 mt-1.5 text-[11px] font-bold tracking-[0.08em]", g.tone)}>{t(g.kind)}</h3>
                    {list.map((r) => <span key={r.text}>{r.text}</span>)}
                  </div>
                );
              })}
            </div>
            {adding ? (
              <form onSubmit={submitRule} className="flex flex-col gap-2.5 border-t border-line pt-3">
                <Label htmlFor="rule-kind">{t("ruleKind")}</Label>
                <select id="rule-kind" value={kind} onChange={(e) => setKind(e.target.value as Rule["kind"])} className="min-h-11 rounded-rs border border-line bg-bg px-3 text-ink">
                  {GROUPS.map((g) => <option key={g.kind} value={g.kind}>{t(g.kind)}</option>)}
                </select>
                <Label htmlFor="rule-text">{t("ruleText")}</Label>
                <Input id="rule-text" value={text} onChange={(e) => setText(e.target.value)} required />
                <div className="flex gap-2">
                  <Button type="submit" variant="primary">{t("ruleSave")}</Button>
                  <Button variant="ghost" onClick={() => setAdding(false)}>{t("ruleCancel")}</Button>
                </div>
              </form>
            ) : <Button className="self-start" onClick={() => { setAdding(true); setAdded(false); }}>{t("addRule")}</Button>}
            <span aria-live="polite" className="text-[13px] text-ok">{added ? t("ruleAdded") : ""}</span>
          </Panel>

          <Panel id="kit-templates" title={t("templates")} action={kit.templates.length > 0 ? <Link href={`/b/${brand.id}/carousel`} className="inline-flex min-h-11 items-center text-[13px] text-muted">{t("openEditor")}</Link> : null}>
            {kit.templates.length === 0 ? <Empty>{t("emptyTemplates")}</Empty> : (
              <ul className="m-0 flex list-none flex-wrap gap-3 p-0 text-xs">
                {kit.templates.map((tp) => (
                  <li key={tp.id} className="flex min-w-[100px] flex-[1_1_100px] flex-col gap-1.5">
                    <span aria-hidden className="grid aspect-[4/5] place-items-center overflow-hidden rounded-rs border border-line bg-bg p-2.5 text-center text-[11px]">
                      {tp.kind === "cover" && <span className="font-display font-[family-name:var(--bd-display)] text-xl">{tp.name}</span>}
                      {tp.kind === "myth-fact" && <span className="flex flex-col gap-1 text-left"><b className="text-accent">{t("myth")}</b><span>…</span><b className="text-accent">{t("fact")}</b><span>…</span></span>}
                      {tp.kind === "outro" && <span className="bg-accent px-2.5 py-1.5 font-bold text-on">{tp.name}</span>}
                    </span>
                    {t(`tpl.${tp.kind}`)}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel id="kit-contrast" title={t("contrast")}>
            {warnings.length === 0 ? <p className="m-0 text-sm font-semibold text-ok">{t("contrastOk")}</p> : (
              <>
                <p className="m-0 text-sm text-warn">{t("contrastFixes", { count: warnings.length })}</p>
                <ul className="m-0 flex flex-col gap-1.5 pl-5 text-[13px]">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
              </>
            )}
            <p className="m-0 text-xs text-muted">{t("contrastNote")}</p>
          </Panel>
        </div>
      </div>
    </>
  );
}
