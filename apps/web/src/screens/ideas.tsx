"use client";
import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { PROPOSALS, type Idea, type Network, type Proposal } from "@brandcd/domain";
import { useAi } from "@/lib/ai-client";
import { useCurrentBrand, useData, useRepo, useWorkspace } from "@/lib/providers";
import { Button, Card, Chip, Input, Label, LinkButton, PageHeader, Pill, cx } from "@/components/ui";

type Filter = "all" | "you" | "ai" | "saved";
const FILTERS: Filter[] = ["all", "you", "ai", "saved"];
const STATUSES = ["new", "proposed", "in_production"] as const;
type Shown = Omit<Proposal, "id" | "ideaId"> & { id: string; seeded: boolean; blocked?: boolean };
type AiProposalOut = { kind: Proposal["kind"]; title: string; hook: string; description: string; face: boolean; shotList?: string; blocked: boolean };
type T = ReturnType<typeof useTranslations>;

/** Mock proposals built from the idea title (variant 0..2 picks a copy set). */
function generate(t: T, idea: Idea, variant: number): Shown[] {
  const v = `gen.${variant}`;
  const title = idea.title;
  return [
    { id: `${idea.id}-g${variant}-reel`, seeded: false, kind: "reel", label: t(`${v}.reel.label`), face: true, networks: ["instagram", "tiktok", "facebook"],
      title: t(`${v}.reel.title`), hook: t(`${v}.reel.hook`, { title }), shotList: t(`${v}.reel.shot`), aiEdit: t(`${v}.reel.edit`) },
    { id: `${idea.id}-g${variant}-carousel`, seeded: false, kind: "carousel", label: t(`${v}.carousel.label`), face: false, networks: ["instagram", "linkedin"],
      title: t(`${v}.carousel.title`), description: t(`${v}.carousel.desc`, { title }) },
    { id: `${idea.id}-g${variant}-text`, seeded: false, kind: "text", label: t("kind.text"), face: false, networks: ["linkedin"],
      title: t(`${v}.text.title`), description: t(`${v}.text.desc`, { title }) },
  ];
}

function EmptyState({ brand, t }: { brand: string; t: T }) {
  return (
    <Card as="section" aria-label={t("empty.title", { brand })} className="flex flex-col gap-3">
      <h2 className="m-0 text-base">{t("empty.title", { brand })}</h2>
      <p className="m-0 text-sm text-muted">{t("empty.body")}</p>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {(["s1", "s2", "s3"] as const).map((s, i) => (
          <li key={s} className="flex items-start gap-3 text-sm">
            <span className="grid size-7 flex-none place-items-center rounded-full bg-soft text-xs font-bold text-accent">{i + 1}</span>
            <span className="pt-0.5">{t(`empty.${s}`)}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

export function IdeasScreen() {
  const t = useTranslations("ideas");
  const repo = useRepo();
  const ai = useAi();
  const [busy, setBusy] = useState(false);
  const [aiProps, setAiProps] = useState<Record<string, Shown[]>>({});
  const { ideas, members } = useData();
  const fmt = useFormatter();
  const brand = useCurrentBrand();
  const { look, setLook } = useWorkspace();
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<"list" | "board">("list");
  const [selected, setSelected] = useState<string | null>(null);
  const [variant, setVariant] = useState(0);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");
  if (!brand) return null;

  const mine = ideas.filter((i) => i.brandId === brand.id);
  const shown = mine.filter((i) => filter === "all" || (filter === "you" && i.source === "you") || (filter === "ai" && i.source !== "you") || (filter === "saved" && i.saved));
  const current = mine.find((i) => i.id === selected) ?? shown[0] ?? mine[0];
  const seeded = current ? PROPOSALS.filter((p) => p.ideaId === current.id) : [];
  const proposals: Shown[] = !current ? [] : aiProps[current.id] ? aiProps[current.id]! : seeded.length > 0 && variant === 0 ? seeded.map((p) => ({ ...p, seeded: true })) : generate(t, current, variant);

  const add = () => {
    const title = draft.trim();
    if (!title) { setStatus(t("needText")); return; }
    const idea = repo.addIdea(brand.id, title);
    setDraft(""); setSelected(idea.id); setVariant(0); setFilter("all"); setStatus(t("added"));
  };
  const askAi = async () => {
    if (ai.live) {
      setBusy(true); setStatus(t("aiBusy"));
      const r = await ai.call<{ ideas: { title: string; source: Idea["source"] }[] }>("ideas", { brandId: brand.id, count: 5 });
      setBusy(false);
      if (!r || !r.ok) { setStatus(r?.error === "budget-exceeded" ? t("aiBudget") : t("aiFailed")); return; }
      let last: Idea | undefined;
      for (const i of r.result.ideas) last = repo.addIdea(brand.id, i.title, i.source);
      if (last) { setSelected(last.id); setVariant(0); }
      setStatus(t("aiAdded"));
      return;
    }
    let last: Idea | undefined;
    for (let i = 4; i >= 0; i--) last = repo.addIdea(brand.id, t(`aiTitles.${i}`), "ai-evergreen");
    if (last) { setSelected(last.id); setVariant(0); }
    setStatus(t("aiAdded"));
  };
  /** Signed in: ask the server for 3 brand-checked proposals for the open idea. Demo: cycle the sample copy sets. */
  const regenerate = async () => {
    if (!current) return;
    if (!ai.live) { setVariant((variant + 1) % 3); return; }
    setBusy(true); setStatus(t("aiBusy"));
    const r = await ai.call<{ proposals: AiProposalOut[] }>("proposals", { brandId: brand.id, text: current.title, note: current.note });
    setBusy(false);
    if (!r || !r.ok) { setStatus(r?.error === "budget-exceeded" ? t("aiBudget") : t("aiFailed")); return; }
    const nets: Record<string, Network[]> = { reel: ["instagram", "tiktok", "facebook"], carousel: ["instagram", "linkedin"], text: ["linkedin"] };
    setAiProps({ ...aiProps, [current.id]: r.result.proposals.map((p, i) => ({ id: `${current.id}-ai${i}-${p.kind}`, seeded: false, kind: p.kind, label: t(`kind.${p.kind}`), face: p.face, networks: nets[p.kind]!,
      title: p.title, hook: p.hook, description: p.description, shotList: p.shotList, blocked: p.blocked })) });
    setStatus(t("aiProposalsReady"));
  };
  const pick = (id: string) => { setSelected(id); setVariant(0); };
  const ownerName = (id?: string) => members.find((m) => m.id === id)?.name;
  const meta = (i: Idea) => (
    <span className="flex flex-wrap gap-x-2 text-[11px] text-muted">
      <span className={(i.status ?? "new") === "in_production" ? "text-ok" : undefined}>{t(`status.${i.status ?? "new"}`)}</span>
      {i.ownerId ? <span>· {ownerName(i.ownerId) ?? ""}</span> : <span>· {t("noOwner")}</span>}
      {i.due ? <span>· {t("due", { date: fmt.dateTime(new Date(`${i.due}T12:00:00`), { month: "short", day: "numeric" }) })}</span> : null}
    </span>
  );
  const note = (i: Idea) => (i.note === "Just added" ? (i.source === "you" ? t("justAdded") : t("mockNote")) : i.note);

  return (
    <>
      <PageHeader kicker={t("kicker", { brand: brand.name })} title={t("title")}>
        <button type="button" role="switch" aria-checked={look} onClick={() => setLook(!look)}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line bg-transparent px-4 text-[13px] text-muted">
          {t("brandLook")} <strong className="text-ink">{look ? brand.name : t("lookOff")}</strong>
        </button>
        <LinkButton href={`/b/${brand.id}/studio`} variant="primary" className="text-on!">{t("newPost")}</LinkButton>
      </PageHeader>

      <section aria-label={t("addSection")} className="flex flex-wrap items-center gap-3 rounded-r border border-line bg-s1 p-3.5">
        <Label htmlFor="idea" className="sr-only">{t("ideaLabel")}</Label>
        <Input id="idea" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }}
          placeholder={t("ideaPlaceholder")} className="min-w-0 flex-[1_1_320px]" />
        <Button onClick={add}>{t("addIdea")}</Button>
        <Button variant="solid" onClick={askAi} disabled={busy}>{t("askAi")}</Button>
        <p role="status" aria-live="polite" className="m-0 basis-full text-xs text-muted empty:hidden">{status}</p>
      </section>

      {mine.length === 0 ? <EmptyState brand={brand.name} t={t} /> : (
        <div className="flex flex-wrap items-start gap-6">
          <section aria-labelledby="inbox-h" className="flex min-w-0 flex-[1_1_320px] flex-col gap-2.5">
            <div className="flex items-baseline justify-between"><h2 id="inbox-h" className="m-0 text-base">{t("inbox")}</h2><span className="text-xs text-muted">{t("count", { count: mine.length })}</span></div>
            <div role="group" aria-label={t("filtersLabel")} className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>{t(`filters.${f}`)}</Chip>)}
              <span className="ml-auto flex gap-1.5" role="group" aria-label={t("viewLabel")}>
                {(["list", "board"] as const).map((v) => <Chip key={v} active={view === v} onClick={() => setView(v)}>{t(`views.${v}`)}</Chip>)}
              </span>
            </div>
            {view === "board" ? (
              <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2">
                {STATUSES.map((st) => (
                  <div key={st} className="flex flex-col gap-1.5 rounded-r border border-line bg-s1 p-2">
                    <h3 className="m-0 px-1 py-1 text-xs font-semibold text-muted">{t(`status.${st}`)} · {shown.filter((i) => (i.status ?? "new") === st).length}</h3>
                    {shown.filter((i) => (i.status ?? "new") === st).map((i) => (
                      <button key={i.id} type="button" aria-pressed={current?.id === i.id} onClick={() => pick(i.id)}
                        className={cx("flex min-h-11 cursor-pointer flex-col gap-1 rounded-rs border p-2.5 text-left font-[inherit] text-[13px] text-ink", current?.id === i.id ? "border-accent bg-soft" : "border-line bg-bg")}>
                        <span className="font-semibold">{i.title}</span>
                        {meta(i)}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            ) : shown.length === 0 ? <p className="m-0 text-sm text-muted">{t("noMatch")}</p> : shown.map((i) => {
              const on = current?.id === i.id;
              return (
                <div key={i.id} className="flex items-stretch gap-1.5">
                  <button type="button" aria-pressed={on} onClick={() => pick(i.id)}
                    className={cx("flex min-h-11 min-w-0 flex-1 cursor-pointer flex-col gap-1.5 rounded-r border p-3.5 text-left font-[inherit] text-ink", on ? "border-accent bg-soft" : "border-line bg-s1")}>
                    <span className={cx("text-[11px] font-bold tracking-[0.06em]", on ? "text-accent" : "text-muted")}>{t(`source.${i.source}`)}</span>
                    <span className="font-semibold">{i.title}</span>
                    <span className="text-xs text-muted">{note(i)}</span>
                    {meta(i)}
                  </button>
                  <button type="button" aria-pressed={!!i.saved} aria-label={t(i.saved ? "unsave" : "save")} title={t(i.saved ? "unsave" : "save")} onClick={() => repo.toggleSaved(i.id)}
                    className={cx("grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-r border border-line bg-s1", i.saved ? "text-accent" : "text-muted")}>
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill={i.saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6"><path d="M6 4h12v17l-6-4-6 4z" /></svg>
                  </button>
                </div>
              );
            })}
          </section>

          {current && (
            <section aria-label={t("proposalsLabel")} className="flex min-w-0 flex-[2_1_560px] flex-col gap-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="m-0 text-base">{t("proposalsTitle", { title: current.title })}</h2>
                <span className="flex items-center gap-2">
                  <span className="text-xs text-muted">{t("variant", { n: variant + 1 })}</span>
                  <Button onClick={regenerate} disabled={busy}>{t("regenerate")}</Button>
                </span>
              </div>
              {proposals.map((p, idx) => {
                const reel = p.kind === "reel";
                return (
                  <Card as="article" key={p.id} className="flex flex-col gap-3 p-[18px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Pill tone={idx === 0 ? "accent" : "ink"}>{p.label}</Pill>
                      <Pill>{p.face ? t("faceOn") : t("faceless")}</Pill>
                      {p.blocked && <Pill tone="danger">{t("needsFix")}</Pill>}
                      <span className="ml-auto text-xs text-muted">{p.networks.map((n: Network) => t(`net.${n}`)).join(" · ")}</span>
                    </div>
                    <h3 className="m-0 text-lg">{p.title}</h3>
                    {p.hook && <p className="font-display m-0 font-[family-name:var(--bd-display)] text-[22px] leading-tight">{p.hook}</p>}
                    {p.description && <p className="m-0 text-[13px] text-muted">{p.description}</p>}
                    {(p.shotList || p.aiEdit) && (
                      <div className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-muted">
                        {p.shotList && <span>{t("shotList", { value: p.shotList })}</span>}
                        {p.aiEdit && <span>{t("aiEdit", { value: p.aiEdit })}</span>}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2.5">
                      {reel ? <LinkButton href={`/b/${brand.id}/studio`} variant="primary" className="text-on!">{t("upload")}</LinkButton>
                        : <LinkButton href={`/b/${brand.id}/calendar`} variant="solid" className="text-bg!">{t("generate")}</LinkButton>}
                      {reel ? <Button onClick={() => setStatus(t("sentShot"))}>{t("sendShot")}</Button>
                        : <Button onClick={() => setStatus(t("tweakStatus"))}>{t("tweak")}</Button>}
                    </div>
                  </Card>
                );
              })}
            </section>
          )}
        </div>
      )}
    </>
  );
}
