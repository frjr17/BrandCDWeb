"use client";
import { useId, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { newBrand, type Locale } from "@brandcd/domain";
import { useRouter } from "@/i18n/navigation";
import { useSession } from "@/lib/auth";
import { useData, useRepo } from "@/lib/providers";
import { Button, Card, Input, Label } from "@/components/ui";

/** "Add a brand": owner of all brands (or demo mode). Creates the brand, then opens its Brand kit to upload the guide. */
export function AddBrand() {
  const t = useTranslations("home");
  const { session } = useSession();
  const { brands } = useData();
  const repo = useRepo();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [lang, setLang] = useState<Locale>("es");
  const [error, setError] = useState("");
  const ids = { name: useId(), lang: useId() };
  const allowed = session.status === "disabled" || (session.status === "ready" && session.role === "owner" && session.brandIds === "all");
  if (!allowed) return null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (n.length < 2) { setError(t("brandNameShort")); return; }
    if (brands.some((b) => b.name.toLowerCase() === n.toLowerCase())) { setError(t("brandExists")); return; }
    const b = newBrand(n, lang, brands.map((x) => x.id));
    repo.addBrand(b);
    router.push(`/b/${b.id}/brand-kit`);
  };
  return (
    <div className="flex flex-col items-end gap-2">
      <Button variant="primary" aria-expanded={open} onClick={() => setOpen(!open)}>{t("addBrand")}</Button>
      {open && (
        <Card as="div" className="w-[min(92vw,340px)]">
          <form onSubmit={submit} className="flex flex-col gap-2">
            <Label htmlFor={ids.name}>{t("brandName")}</Label>
            <Input id={ids.name} required value={name} onChange={(e) => { setName(e.target.value); setError(""); }} aria-describedby={error ? `${ids.name}-e` : undefined} aria-invalid={!!error} />
            <Label htmlFor={ids.lang}>{t("brandLanguage")}</Label>
            <select id={ids.lang} value={lang} onChange={(e) => setLang(e.target.value as Locale)} className="min-h-11 rounded-rs border border-line bg-s1 px-3 text-ink">
              <option value="es">{t("langEs")}</option><option value="en">{t("langEn")}</option>
            </select>
            {error && <p id={`${ids.name}-e`} role="alert" className="m-0 text-xs text-danger">{error}</p>}
            <div className="flex gap-2"><Button type="submit" variant="primary">{t("brandCreate")}</Button><Button type="button" variant="ghost" onClick={() => setOpen(false)}>{t("inviteCancel")}</Button></div>
          </form>
        </Card>
      )}
    </div>
  );
}
