"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { checkText, hasBlockers, type Thread } from "@brandcd/domain";
import { useCurrentBrand, useData, useRepo } from "@/lib/providers";
import { Button, Card, Chip, Kicker, LinkButton, PageHeader, Textarea, cx } from "@/components/ui";

type Filter = "all" | "clients" | "comments" | "dms";
const FILTERS: Filter[] = ["all", "clients", "comments", "dms"];
const PEOPLE = ["th1", "th2", "th3", "th4"];

export function InboxScreen() {
  const t = useTranslations("inbox");
  const tn = useTranslations("shell");
  const repo = useRepo();
  const { threads, brands } = useData();
  const brand = useCurrentBrand() ?? brands[0]!;
  const mine = useMemo(() => threads.filter((th) => th.brandId === brand.id), [threads, brand.id]);
  const [filter, setFilter] = useState<Filter>("all");
  const [selId, setSelId] = useState<string | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<{ tone: "ok" | "error" | "info"; text: string; problems?: string[]; link?: boolean } | null>(null);

  const handledCount = threads.filter((th) => th.handled).length;
  const waiting = mine.length ? Math.max(0, 18 - handledCount) : 0;
  const clientCount = mine.filter((th) => th.flag === "client").length;
  const visible = mine.filter((th) => filter === "all" || (filter === "clients" && th.flag === "client") || (filter === "comments" && th.type === "comment") || (filter === "dms" && th.type === "dm"));
  const sel: Thread | undefined = mine.find((th) => th.id === selId) ?? mine.find((th) => !th.handled) ?? mine[0];
  const networkName = (n: string) => tn(`networks.${n}`);

  const select = (id: string) => { setSelId(id); setPicked(null); setDraft(""); setStatus(null); };
  const pick = (i: number) => { if (!sel) return; setPicked(i); setDraft(sel.suggestions[i]!.text); setStatus(null); };

  const send = () => {
    if (!sel) return;
    const text = draft.trim();
    if (!text) { setStatus({ tone: "error", text: t("emptyReply") }); return; }
    // Check the chosen suggestion and whatever is in the box (the user may have edited it).
    const texts = new Set([text, ...(picked !== null ? [sel.suggestions[picked]!.text] : [])]);
    const problems = [...texts].flatMap((x) => checkText(brand, x, { hasRequiredNotes: true }).filter((c) => c.severity === "fix").map((c) => `${c.title}. ${c.detail}`));
    if (hasBlockers(checkText(brand, text, { hasRequiredNotes: true })) || problems.length) { setStatus({ tone: "error", text: t("blocked"), problems }); return; }
    repo.markThreadHandled(sel.id);
    setStatus({ tone: "ok", text: t("sent") });
    setDraft(""); setPicked(null);
  };

  const person = PEOPLE.includes(sel?.id ?? "") ? (sel?.id as string) : "unknown";
  const flagLabel = (th: Thread) => (th.flag ? t(`flag.${th.flag}`) : null);

  return (
    <>
      <PageHeader kicker={t("kicker", { brand: brand.name, count: brand.networks.length })} title={t("title", { count: waiting })}>
        {mine.length > 0 && (
          <div role="group" aria-label={t("filters.label")} className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <Chip key={f} active={filter === f} onClick={() => setFilter(f)} className={filter !== f && f === "clients" ? "border-accent text-accent" : undefined}>
                {t(`filters.${f}`, { count: clientCount })}
              </Chip>
            ))}
          </div>
        )}
      </PageHeader>

      {mine.length === 0 || !sel ? (
        <Card as="section" aria-label={t("list")} className="flex flex-col items-start gap-2 p-8">
          <h2 className="m-0 text-base">{t("empty.title")}</h2>
          <p className="m-0 text-sm text-muted">{t("empty.body")}</p>
        </Card>
      ) : (
        <div className="flex flex-wrap items-stretch gap-5">
          <section aria-label={t("list")} className="flex min-w-0 flex-[1_1_300px] flex-col self-start overflow-hidden rounded-r border border-line bg-s1">
            {visible.length === 0 && <p className="m-0 p-4 text-sm text-muted">{t("none")}</p>}
            {visible.map((th) => (
              <button key={th.id} type="button" aria-current={th.id === sel.id ? "true" : undefined} onClick={() => select(th.id)}
                className={cx("flex min-h-11 cursor-pointer flex-col gap-1 border-0 border-b border-line px-4 py-3.5 text-left font-[inherit] text-ink last:border-b-0", th.id === sel.id ? "bg-soft" : "bg-transparent")}>
                <span className="flex justify-between gap-2 text-xs text-muted"><span>{th.person} · {t(`kind.${th.type}`, { network: networkName(th.network) })}</span><span>{th.ago}</span></span>
                <span className="font-semibold">{th.text}</span>
                {th.flag && <span className={cx("self-start text-[11px] font-bold", th.flag === "client" ? "text-accent" : "text-muted")}>{flagLabel(th)}</span>}
                {th.auto && <span className="text-xs text-muted">{t("autoNote")}</span>}
                {th.handled && <span className="self-start text-[11px] font-bold text-ok">{t("handled")}</span>}
              </button>
            ))}
          </section>

          <Card as="section" aria-label={t("thread")} className="flex min-w-0 flex-[2_1_440px] flex-col gap-3.5 p-[18px]">
            {sel.context && <span className="text-xs text-muted">{sel.context}</span>}
            <div className="max-w-[80%] self-start rounded-r bg-s2 px-3.5 py-3">{sel.text}</div>
            {sel.auto ? (
              <p className="m-0 rounded-rs border border-line p-3 text-sm text-muted">{t("autoThread")}</p>
            ) : (
              <>
                <h2 className="m-0 text-[13px] font-semibold">{t("suggested", { brand: brand.name })}</h2>
                {sel.suggestions.map((s, i) => (
                  <button key={i} type="button" aria-pressed={picked === i} onClick={() => pick(i)}
                    className={cx("flex min-h-11 cursor-pointer flex-col gap-1.5 rounded-r border bg-transparent p-3.5 text-left font-[inherit] text-ink", picked === i ? "border-accent" : "border-line")}>
                    <span>{s.text}</span>
                    <span className="text-xs text-muted">{s.note}</span>
                  </button>
                ))}
                <div className="mt-auto flex flex-wrap gap-2.5">
                  <label htmlFor="inbox-reply" className="sr-only">{t("replyLabel")}</label>
                  <Textarea id="inbox-reply" rows={2} value={draft} placeholder={t("replyPlaceholder")} disabled={sel.handled}
                    onChange={(e) => { setDraft(e.target.value); setPicked(null); setStatus(null); }} className="min-w-0 flex-[1_1_240px]" />
                  <Button variant="primary" onClick={send} disabled={sel.handled}>{t("send")}</Button>
                </div>
              </>
            )}
            <div aria-live="polite">
              {status && (
                <div role={status.tone === "error" ? "alert" : "status"} className={cx("text-sm", status.tone === "error" ? "text-danger" : "text-ok")}>
                  <p className="m-0">{status.text}</p>
                  {status.problems && <ul className="m-0 mt-1 pl-5">{status.problems.map((p, i) => <li key={i}>{p}</li>)}</ul>}
                </div>
              )}
              {!status && sel.handled && !sel.auto && <p className="m-0 text-sm text-muted">{t("handled")}</p>}
            </div>
          </Card>

          <Card as="section" aria-label={t("person.label")} className="flex min-w-0 flex-[1_1_260px] flex-col gap-3 self-start p-[18px]">
            <h2 className="m-0 text-base">{sel.person}</h2>
            <dl className="m-0 flex flex-col gap-2 text-[13px]">
              {(["found", "earlier", "interest"] as const).map((k) => (
                <div key={k} className="flex justify-between gap-2"><dt className="text-muted">{t(`person.${k}`)}</dt><dd className="m-0 text-right">{t(`people.${person}.${k}`)}</dd></div>
              ))}
            </dl>
            <PersonActions key={sel.id} thread={sel} brandId={brand.id} />
            <Button variant="ghost" className="self-start text-danger!" onClick={() => {
              if (!window.confirm(t("erase.confirm", { person: sel.person }))) return;
              const n = repo.deletePerson(brand.id, sel.person);
              setStatus({ tone: "ok", text: t("erase.done", { person: sel.person, count: n }) });
            }}>{t("erase.button")}</Button>
          </Card>
        </div>
      )}
      <Kicker className="sr-only">{tn("nav.inbox")}</Kicker>
    </>
  );
}

function PersonActions({ thread, brandId }: { thread: Thread; brandId: string }) {
  const t = useTranslations("inbox");
  const repo = useRepo();
  const [msg, setMsg] = useState("");
  const [saved, setSaved] = useState(false);
  return (
    <>
      <Button variant="solid" onClick={() => setMsg(t("actions.consultDone", { person: thread.person }))}>{t("actions.consult")}</Button>
      <Button onClick={() => setMsg(t("actions.whatsappDone", { person: thread.person }))}>{t("actions.whatsapp")}</Button>
      <Button variant="ghost" disabled={saved} className="justify-start !px-0" onClick={() => { repo.addIdea(brandId, thread.text.replace(/^“|”$/g, ""), "ai-client-questions"); setSaved(true); setMsg(t("actions.ideaDone")); }}>{t("actions.idea")}</Button>
      <p aria-live="polite" className="m-0 text-xs text-ok">{msg}</p>
      {saved && <LinkButton href={`/b/${brandId}/ideas`} variant="outline">{t("actions.ideaLink")}</LinkButton>}
    </>
  );
}
