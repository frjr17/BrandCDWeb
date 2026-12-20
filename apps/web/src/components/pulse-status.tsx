"use client";
import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { useFormatter, useTranslations } from "next-intl";
import { useSession } from "@/lib/auth";
import { firebase } from "@/lib/firebase/client";

type Src = { id: string; status: "ok" | "down"; lastOkAt?: string; error?: string };

/** Collector health: when Pulse last updated and which sources are down. Real sessions only. */
export function PulseStatus() {
  const t = useTranslations("pulse");
  const f = useFormatter();
  const { session } = useSession();
  const live = session.status === "ready" && session.role !== "approver";
  const [sources, setSources] = useState<Src[]>([]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    const off = onSnapshot(collection(firebase().db, "pulseSources"), (q) => setSources(q.docs.map((d) => ({ ...(d.data() as Src), id: d.id }))), () => {});
    const tick = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => { off(); window.clearInterval(tick); };
  }, [live]);
  if (!live) return null;
  if (sources.length === 0) return <p role="status" className="m-0 text-xs text-muted">{t("status.never")}</p>;
  const last = Math.max(...sources.map((s) => (s.lastOkAt ? Date.parse(s.lastOkAt) : 0)));
  const down = sources.filter((s) => s.status === "down");
  return (
    <div role="status" className="flex flex-col gap-1 text-xs text-muted">
      <span>{last ? t("status.updated", { when: f.relativeTime(last, now) }) : t("status.never")}</span>
      {down.map((s) => <span key={s.id} className="text-warn">{t("status.down", { source: s.id })}</span>)}
    </div>
  );
}
