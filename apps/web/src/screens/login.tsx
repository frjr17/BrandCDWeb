"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { GoogleAuthProvider, isSignInWithEmailLink, sendSignInLinkToEmail, signInWithEmailLink, signInWithPopup } from "firebase/auth";
import { useRouter } from "@/i18n/navigation";
import { firebase } from "@/lib/firebase/client";
import { Button, Card, Input, Label } from "@/components/ui";

const KEY = "bcd-email-for-signin";
export function LoginScreen() {
  const t = useTranslations("auth");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const finishing = useRef(false); // the one-time code must be used once, even when React runs the effect twice in dev

  useEffect(() => { // finishing an email-link sign-in
    const { auth } = firebase();
    if (finishing.current || !isSignInWithEmailLink(auth, window.location.href)) return;
    finishing.current = true;
    const saved = window.localStorage.getItem(KEY);
    if (!saved) { setMsg({ kind: "error", text: t("sameDevice") }); return; }
    signInWithEmailLink(auth, saved, window.location.href).then(() => { window.localStorage.removeItem(KEY); router.replace("/"); }).catch(() => setMsg({ kind: "error", text: t("linkInvalid") }));
  }, [router, t]);

  const sendLink = async () => {
    setBusy(true); setMsg(null);
    try {
      await sendSignInLinkToEmail(firebase().auth, email.trim(), { url: `${window.location.origin}${window.location.pathname}`, handleCodeInApp: true });
      window.localStorage.setItem(KEY, email.trim()); setMsg({ kind: "ok", text: t("linkSent", { email: email.trim() }) });
    } catch { setMsg({ kind: "error", text: t("sendFailed") }); } finally { setBusy(false); }
  };
  const google = async () => {
    setBusy(true); setMsg(null);
    try { await signInWithPopup(firebase().auth, new GoogleAuthProvider()); router.replace("/"); } catch { setMsg({ kind: "error", text: t("googleFailed") }); } finally { setBusy(false); }
  };
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 p-6">
      <img src="/brand/lockup-on-dark.svg" alt="Brand CD" className="h-8 w-auto self-start" />
      <h1 className="m-0 font-[family-name:var(--bd-display)] text-4xl">{t("title")}</h1>
      <Card className="flex flex-col gap-3">
        <Label htmlFor="email">{t("email")}</Label>
        <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("emailPlaceholder")} />
        <Button variant="primary" disabled={busy || !email.includes("@")} onClick={sendLink}>{t("sendLink")}</Button>
        <Button disabled={busy} onClick={google}>{t("google")}</Button>
        <p role="status" aria-live="polite" className={`m-0 min-h-5 text-sm ${msg?.kind === "error" ? "text-danger" : "text-ok"}`}>{msg?.text}</p>
      </Card>
      <p className="m-0 text-xs text-muted">{t("inviteOnly")}</p>
    </main>
  );
}
