"use client";
import { useCallback, useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { can } from "@brandcd/domain";
import { useSession } from "@/lib/auth";
import { Button, Card } from "@/components/ui";

type LinkRow = { jti: string; createdAt: string; expiresAt: number; revoked: boolean; active: boolean };

/** Phone approval links for one brand: create (shown once, copy), list, revoke. Real sessions only. */
export function ApproverLinks({ brandId }: { brandId: string }) {
  const t = useTranslations("calendar");
  const f = useFormatter();
  const { session } = useSession();
  const allowed = session.status === "ready" && can(session.role, "approver.link.create") && (session.brandIds === "all" || session.brandIds.includes(brandId));
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [fresh, setFresh] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  const api = useCallback(async (path: string, init?: RequestInit) => {
    if (session.status !== "ready") throw new Error("no-session");
    const token = await session.user.getIdToken();
    const r = await fetch(path, { ...init, headers: { "content-type": "application/json", authorization: `Bearer ${token}` } });
    const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    if (!r.ok) throw new Error(String(j.error ?? "failed"));
    return j;
  }, [session]);
  const load = useCallback(async () => {
    if (!allowed) return;
    try { setLinks(((await api(`/api/approval-links?brandId=${encodeURIComponent(brandId)}`)) as { links: LinkRow[] }).links); } catch { setStatus(t("linksFailed")); }
  }, [allowed, api, brandId, t]);
  useEffect(() => { void load(); }, [load]);
  if (!allowed) return null;

  const create = async () => {
    setStatus("");
    try {
      const j = (await api("/api/approval-links", { method: "POST", body: JSON.stringify({ brandId }) })) as { path: string };
      setFresh(`${window.location.origin}/${document.documentElement.lang || "es"}${j.path}`); await load();
    } catch { setStatus(t("linksFailed")); }
  };
  const copy = async () => { if (fresh) { try { await navigator.clipboard.writeText(fresh); setStatus(t("linkCopied")); } catch { setStatus(t("linkCopyFailed")); } } };
  const revoke = async (jti: string) => {
    if (!window.confirm(t("revokeConfirm"))) return;
    try { await api(`/api/approval-links/${jti}`, { method: "DELETE" }); setStatus(t("revoked")); await load(); } catch { setStatus(t("linksFailed")); }
  };
  const d = (ms: number) => f.dateTime(new Date(ms), { month: "short", day: "numeric" });

  return (
    <Card as="section" aria-labelledby="links-h" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="links-h" className="m-0 text-base">{t("linksTitle")}</h2>
        <Button onClick={create}>{t("linkCreate")}</Button>
      </div>
      <p className="m-0 text-xs text-muted">{t("linksNote")}</p>
      {fresh && (
        <div className="flex flex-col gap-2 rounded-rs border border-accent bg-bg p-3">
          <span className="text-xs text-muted">{t("linkOnce")}</span>
          <input readOnly aria-label={t("linkField")} value={fresh} onFocus={(e) => e.currentTarget.select()} className="min-h-11 rounded-rs border border-line bg-s1 px-3 text-sm text-ink" />
          <Button className="self-start" onClick={copy}>{t("linkCopy")}</Button>
        </div>
      )}
      <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
        {links.map((l) => (
          <li key={l.jti} className="flex items-center justify-between gap-2 border-t border-line pt-2">
            <span>{t("linkRow", { created: d(Date.parse(l.createdAt)), expires: d(l.expiresAt) })} · <span className={l.active ? "text-ok" : "text-muted"}>{t(l.revoked ? "linkRevoked" : l.active ? "linkActive" : "linkExpired")}</span></span>
            {l.active && <Button variant="ghost" onClick={() => revoke(l.jti)}>{t("linkRevoke")}</Button>}
          </li>
        ))}
        {links.length === 0 && <li className="text-muted">{t("linksNone")}</li>}
      </ul>
      <p role="status" className="m-0 min-h-4 text-xs text-muted">{status}</p>
    </Card>
  );
}
