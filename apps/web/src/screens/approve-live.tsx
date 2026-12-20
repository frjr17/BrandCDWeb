"use client";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { createMemoryRepo, initialState, type Brand, type Post, type Repo } from "@brandcd/domain";
import { RepoProvider } from "@/lib/providers";
import { authRequired } from "@/lib/firebase/config";
import { ApproveScreen } from "./approve";

type Loaded = { brand: Brand; posts: Post[] };

/** Real approval link: loads what the link covers from the API and sends decisions back. Demo mode when auth is off. */
export function ApproveEntry({ token }: { token: string }) {
  if (!authRequired) return <ApproveScreen />;
  return <Live token={token} />;
}

function Live({ token }: { token: string }) {
  const t = useTranslations("approve");
  const [state, setState] = useState<{ kind: "loading" } | { kind: "error"; reason: string } | { kind: "ok"; data: Loaded }>({ kind: "loading" });
  useEffect(() => {
    fetch(`/api/approval/${encodeURIComponent(token)}`).then(async (r) => {
      const j = await r.json();
      if (!r.ok || !j.brand) setState({ kind: "error", reason: j.error ?? "unknown" }); else setState({ kind: "ok", data: j });
    }).catch(() => setState({ kind: "error", reason: "unknown" }));
  }, [token]);

  if (state.kind === "loading") return <p role="status" className="p-6 text-muted">{t("linkLoading")}</p>;
  if (state.kind === "error") return <div className="flex flex-col gap-2 p-6"><h1 className="m-0 text-xl font-semibold">{t(state.reason === "expired" ? "linkExpired" : "linkInvalid")}</h1></div>;
  return <LiveInner token={token} data={state.data} />;
}

function LiveInner({ token, data }: { token: string; data: Loaded }) {
  const t = useTranslations("approve");
  const [failed, setFailed] = useState(false);
  const repo = useMemo<Repo>(() => {
    const inner = createMemoryRepo({ ...initialState(), brands: [data.brand], posts: data.posts, ideas: [], threads: [], proposals: [], trends: [], members: [] });
    const pending = new Map<string, { atSec: number; text: string }[]>();
    return {
      ...inner,
      addPostComment(id, atSec, text, by) { pending.set(id, [...(pending.get(id) ?? []), { atSec, text }]); inner.addPostComment(id, atSec, text, by); },
      setPostState(id, to) {
        if (to !== "approved" && to !== "changes_requested") return;
        inner.setPostState(id, to);
        fetch(`/api/approval/${encodeURIComponent(token)}`, { method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ postId: id, action: to === "approved" ? "approve" : "changes", comments: pending.get(id) ?? [] }) }).then((r) => { if (!r.ok) setFailed(true); }).catch(() => setFailed(true));
      },
    };
  }, [data, token]);
  return (
    <RepoProvider repo={repo}>
      {failed ? (
        <div role="alert" className="m-4 flex flex-col gap-2 rounded-r border border-danger p-4 text-ink">
          <p className="m-0">{t("decisionFailed")}</p>
          <button type="button" onClick={() => window.location.reload()} className="min-h-11 cursor-pointer rounded-rs border border-line bg-transparent px-3 text-ink">{t("retry")}</button>
        </div>
      ) : null}
      <ApproveScreen brandId={data.brand.id} />
    </RepoProvider>
  );
}
