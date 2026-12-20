"use client";
import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import type { Role } from "@brandcd/domain";
import { useSession } from "@/lib/auth";
import { useData } from "@/lib/providers";
import { Button, Card, Input, Label } from "@/components/ui";

type Row = { key: string; name: string; role: Role; brandIds: string[] | "all"; removable?: string };

/** Team list with invite and remove. Real people come from the server (owner only); demo mode shows the sample team. */
export function TeamCard() {
  const t = useTranslations("home");
  const { session } = useSession();
  const { brands, members } = useData();
  const live = session.status === "ready";
  const isOwner = live && session.role === "owner" && session.brandIds === "all";
  const [real, setReal] = useState<Row[] | null>(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("editor");
  const [brandId, setBrandId] = useState("");
  const ids = { email: useId(), role: useId(), brand: useId() };

  const api = useCallback(async (path: string, init?: RequestInit) => {
    if (session.status !== "ready") throw new Error("no-session");
    const token = await session.user.getIdToken();
    const r = await fetch(path, { ...init, headers: { "content-type": "application/json", authorization: `Bearer ${token}` } });
    const j = (await r.json().catch(() => ({}))) as { error?: string } & Record<string, unknown>;
    if (!r.ok) throw new Error(j.error ?? "failed");
    return j;
  }, [session]);

  const load = useCallback(async () => {
    if (!isOwner) return;
    try {
      const j = (await api("/api/members")) as { members: { uid: string; email: string; role: Role; brandIds: string[] | "all" }[] };
      setReal(j.members.map((m) => ({ key: m.uid, name: m.email, role: m.role, brandIds: m.brandIds, removable: m.uid })));
    } catch { setStatus(t("teamLoadFailed")); }
  }, [api, isOwner, t]);
  useEffect(() => { void load(); }, [load]);

  const rows: Row[] = real ?? members.map((m) => ({ key: m.id, name: m.name === "You" ? t("you") : m.name, role: m.role, brandIds: m.brandIds }));
  const needsBrand = role !== "owner";
  const errText = (code: string) => (t.has(`inviteError.${code}` as never) ? t(`inviteError.${code}` as never) : t("inviteError.failed"));
  const scope = (ids: string[] | "all") => ids === "all" ? t("scopeAll") : t("scopeOnly", { brand: brands.find((b) => b.id === ids[0])?.name ?? ids[0] ?? "" });

  const invite = async (e: FormEvent) => {
    e.preventDefault();
    if (!live) { setStatus(t("inviteDemo")); return; }
    setStatus(t("inviting"));
    try {
      const brandIds = role === "owner" ? "all" : role === "approver" ? [brandId] : brandId ? [brandId] : "all";
      await api("/api/members", { method: "POST", body: JSON.stringify({ email, role, brandIds }) });
      setStatus(t("invited", { email })); setEmail(""); setOpen(false); await load();
    } catch (err) { setStatus(errText((err as Error).message)); }
  };
  const remove = async (r: Row) => {
    if (!r.removable || !window.confirm(t("removeConfirm", { name: r.name }))) return;
    try { await api(`/api/members/${r.removable}`, { method: "DELETE" }); setStatus(t("removed", { name: r.name })); await load(); }
    catch (err) { setStatus(errText((err as Error).message)); }
  };

  return (
    <Card as="section" aria-labelledby="team-h" className="flex flex-[1_1_300px] flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 id="team-h" className="m-0 text-base">{t("team")}</h2>
        {(isOwner || !live) && <Button aria-expanded={open} onClick={() => setOpen(!open)}>{t("invite")}</Button>}
      </div>
      {open && (
        <form onSubmit={invite} className="flex flex-col gap-2 rounded-rs border border-line bg-bg p-3">
          <Label htmlFor={ids.email}>{t("inviteEmail")}</Label>
          <Input id={ids.email} type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Label htmlFor={ids.role}>{t("inviteRole")}</Label>
          <select id={ids.role} value={role} onChange={(e) => { setRole(e.target.value as Role); setBrandId(""); }} className="min-h-11 rounded-rs border border-line bg-s1 px-3 text-ink">
            {(["editor", "approver", "owner"] as const).map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}
          </select>
          {needsBrand && (<>
            <Label htmlFor={ids.brand}>{t("inviteBrand")}</Label>
            <select id={ids.brand} value={brandId} required={role === "approver"} onChange={(e) => setBrandId(e.target.value)} className="min-h-11 rounded-rs border border-line bg-s1 px-3 text-ink">
              {role === "editor" && <option value="">{t("scopeAll")}</option>}
              {role === "approver" && <option value="" disabled>{t("choose")}</option>}
              {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </>)}
          <div className="flex gap-2"><Button type="submit" variant="primary">{t("inviteSend")}</Button><Button type="button" variant="ghost" onClick={() => setOpen(false)}>{t("inviteCancel")}</Button></div>
        </form>
      )}
      {rows.map((m) => (
        <div key={m.key} className="flex items-center justify-between gap-2 border-t border-line pt-2.5 text-sm">
          <span className="min-w-0 break-words">{m.name}</span>
          <span className="flex items-center gap-2 text-muted">
            <span>{t(`roles.${m.role}`)} · {scope(m.brandIds)}</span>
            {isOwner && m.removable && m.removable !== (session.status === "ready" ? session.user.uid : "") && <Button variant="ghost" aria-label={t("removeLabel", { name: m.name })} onClick={() => remove(m)}>{t("remove")}</Button>}
          </span>
        </div>
      ))}
      <p role="status" className="m-0 min-h-4 text-xs text-muted">{status}</p>
      <p className="m-0 text-xs text-muted">{t("approverNote")}</p>
    </Card>
  );
}
