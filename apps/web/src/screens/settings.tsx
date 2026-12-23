"use client";
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button, Chip, PageHeader, cx } from "@/components/ui";
import { TeamCard } from "@/components/team-card";
import { useData, useWorkspace, type Motion } from "@/lib/providers";

const SECTIONS = ["accounts", "team", "approval", "ai", "privacy", "notify", "integrations", "plan", "portal", "shortcuts", "motion"] as const;
const ROLES = ["owner", "editor", "approver"] as const;
const PERMS = ["create", "publish", "approve", "billing", "team"] as const;
const MATRIX: Record<(typeof ROLES)[number], (typeof PERMS)[number][]> = {
  owner: ["create", "publish", "approve", "billing", "team"],
  editor: ["create", "publish"],
  approver: ["approve"],
};
const INTEGRATIONS = ["drive", "whatsapp", "slack", "api"] as const;
const SHORTCUTS = [["Ctrl K", "search"], ["C", "create"], ["G A", "approvals"], ["G C", "calendar"], ["Esc", "close"]] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="flex scroll-mt-6 flex-col gap-3 rounded-r border border-line bg-s1 p-5">
      <h2 id={`${id}-h`} className="m-0 text-lg">{title}</h2>
      {children}
    </section>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-[13px]">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} className="size-5 accent-[var(--bd-accent)]" />
    </label>
  );
}

export function SettingsScreen() {
  const t = useTranslations("settings");
  const tn = useTranslations("shell");
  const { brands } = useData();
  const { motion, setMotion } = useWorkspace();
  const [status, setStatus] = useState("");
  const [steps, setSteps] = useState({ internal: true, check: true, client: true });
  const [ai, setAi] = useState({ label: true, consent: true });
  const [notify, setNotify] = useState({ approvals: true, expired: true, trends: true, digest: false });
  const note = (k: string) => setStatus(t(`notes.${k}`));

  return (
    <>
      <PageHeader kicker={t("kicker")} title={t("title")} />
      <p className="m-0 text-xs text-muted" aria-live="polite">{status}</p>
      <div className="flex flex-wrap items-start gap-6">
        <nav aria-label={t("jump")} className="flex flex-[0_1_200px] flex-col gap-0.5 max-[760px]:flex-row max-[760px]:flex-wrap">
          {SECTIONS.map((s) => (
            <a key={s} href={`#${s}`} className="flex min-h-11 items-center rounded-rs px-3 text-[13px] text-muted hover:bg-s1 hover:text-ink">{t(`nav.${s}`)}</a>
          ))}
        </nav>

        <div className="flex min-w-0 flex-[1_1_560px] flex-col gap-5">
          <Section id="accounts" title={t("nav.accounts")}>
            <ul className="m-0 flex list-none flex-col p-0">
              {brands.flatMap((b) => b.networks.map((n) => {
                const expired = b.expired.includes(n);
                const connected = b.connected.includes(n);
                return (
                  <li key={`${b.id}-${n}`} className="flex min-h-12 flex-wrap items-center justify-between gap-3 border-t border-line py-2 text-[13px] first:border-t-0">
                    <span><strong className="font-semibold">{b.name}</strong> · {tn(`networks.${n}`)}</span>
                    <span className="flex items-center gap-3">
                      <span className={cx(expired ? "text-danger" : connected ? "text-ok" : "text-muted")}>{t(expired ? "state.expired" : connected ? "state.connected" : "state.off")}</span>
                      {expired || !connected ? <Button onClick={() => note("reconnect")}>{t(expired ? "reconnect" : "connect")}</Button> : null}
                    </span>
                  </li>
                );
              }))}
            </ul>
          </Section>

          <Section id="team" title={t("nav.team")}>
            <TeamCard />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] border-collapse text-[13px]">
                <caption className="pb-2 text-left text-muted">{t("matrixCaption")}</caption>
                <thead><tr><th scope="col" className="py-2 text-left font-medium text-muted">{t("permission")}</th>
                  {ROLES.map((r) => <th key={r} scope="col" className="py-2 font-medium text-muted">{t(`roles.${r}`)}</th>)}</tr></thead>
                <tbody>
                  {PERMS.map((p) => (
                    <tr key={p} className="border-t border-line">
                      <th scope="row" className="py-2.5 text-left font-normal">{t(`perms.${p}`)}</th>
                      {ROLES.map((r) => <td key={r} className="text-center">{MATRIX[r].includes(p) ? <span className="text-ok">{t("yes")}</span> : <span className="text-muted">{t("no")}</span>}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="approval" title={t("nav.approval")}>
            <p className="m-0 text-[13px] text-muted">{t("approvalBody")}</p>
            {(["internal", "check", "client"] as const).map((k) => (
              <Toggle key={k} label={t(`steps.${k}`)} on={steps[k]} onChange={(v) => setSteps({ ...steps, [k]: v })} />
            ))}
            <p className="m-0 text-xs text-muted">{t("approvalRule")}</p>
          </Section>

          <Section id="ai" title={t("nav.ai")}>
            <Toggle label={t("aiLabel")} on={ai.label} onChange={(v) => setAi({ ...ai, label: v })} />
            <Toggle label={t("aiConsent")} on={ai.consent} onChange={(v) => setAi({ ...ai, consent: v })} />
          </Section>

          <Section id="privacy" title={t("nav.privacy")}>
            <p className="m-0 text-[13px] text-muted">{t("privacyBody")}</p>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
              <dt className="text-muted">{t("retention")}</dt><dd className="m-0">{t("retentionValue")}</dd>
              <dt className="text-muted">{t("location")}</dt><dd className="m-0">{t("locationValue")}</dd>
            </dl>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => note("export")}>{t("exportData")}</Button>
              <Button onClick={() => note("delete")} className="text-danger">{t("deleteData")}</Button>
            </div>
          </Section>

          <Section id="notify" title={t("nav.notify")}>
            {(["approvals", "expired", "trends", "digest"] as const).map((k) => (
              <Toggle key={k} label={t(`notify.${k}`)} on={notify[k]} onChange={(v) => setNotify({ ...notify, [k]: v })} />
            ))}
          </Section>

          <Section id="integrations" title={t("nav.integrations")}>
            <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3 p-0">
              {INTEGRATIONS.map((k) => (
                <li key={k} className="flex flex-col gap-2 rounded-rs border border-line p-3 text-[13px]">
                  <strong className="font-semibold">{t(`integrations.${k}.name`)}</strong>
                  <span className="text-muted">{t(`integrations.${k}.body`)}</span>
                  <Button onClick={() => note("integration")} className="self-start">{t("connect")}</Button>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="plan" title={t("nav.plan")}>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
              <dt className="text-muted">{t("planName")}</dt><dd className="m-0">{t("planValue")}</dd>
              <dt className="text-muted">{t("brands")}</dt><dd className="m-0">{t("brandsValue", { count: brands.length })}</dd>
              <dt className="text-muted">{t("aiUsage")}</dt><dd className="m-0">{t("aiUsageValue")}</dd>
            </dl>
            <Button onClick={() => note("billing")} className="self-start">{t("manageBilling")}</Button>
          </Section>

          <Section id="portal" title={t("nav.portal")}>
            <p className="m-0 text-[13px] text-muted">{t("portalBody")}</p>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
              <dt className="text-muted">{t("domain")}</dt><dd className="m-0">{t("domainValue")}</dd>
              <dt className="text-muted">{t("logo")}</dt><dd className="m-0">{t("logoValue")}</dd>
            </dl>
          </Section>

          <Section id="shortcuts" title={t("nav.shortcuts")}>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[13px]">
              {SHORTCUTS.map(([keys, k]) => (
                <div key={k} className="contents"><dt><kbd className="rounded-rs border border-line bg-bg px-2 py-0.5 font-mono text-xs">{keys}</kbd></dt><dd className="m-0">{t(`keys.${k}`)}</dd></div>
              ))}
            </dl>
          </Section>

          <Section id="motion" title={t("nav.motion")}>
            <p className="m-0 text-[13px] text-muted">{t("motionBody")}</p>
            <div role="group" aria-label={t("nav.motion")} className="flex flex-wrap gap-2">
              {(["bold", "calm"] as Motion[]).map((m) => (
                <Chip key={m} active={motion === m} onClick={() => setMotion(m)}>{t(`motion.${m}`)}</Chip>
              ))}
            </div>
            <p className="m-0 text-xs text-muted">{t("motionReduced")}</p>
          </Section>
        </div>
      </div>
    </>
  );
}
