import { collection, deleteDoc, doc, onSnapshot, query, setDoc, updateDoc, where, type Firestore, type Unsubscribe } from "firebase/firestore";
import { initialState, transition, edit as editPost, type Brand, type Idea, type Role, type Post, type PostState, type Repo, type State, type Thread, type TrendItem } from "@brandcd/domain";

/**
 * Firestore implementation of the Repo seam (D3). Layout in the `brand-cd` database:
 *   brands/{brandId}                     Brand (kit and theme inside)
 *   brands/{brandId}/ideas|posts|threads documents
 * Listeners keep the synchronous `get()` snapshot current; writes go straight to Firestore and the SDK's local
 * latency compensation fires the listeners immediately. Proposals, trends, members and "today" still come from the
 * in-memory seed until their collections exist (documented in docs/VALIDATION.md).
 * `brandIds`: what the signed-in member may read (claims `bcd_brands`); "all" lists the brands collection.
 */
export function createFirestoreRepo(db: Firestore, brandIds: string[] | "all", onError: (e: Error) => void = console.error, role: Role = "editor"): Repo & { dispose(): void; ready: Promise<void> } {
  const seed = initialState();
  let s: State = { ...seed, brands: [], ideas: [], posts: [], threads: [] };
  const subs = new Set<() => void>();
  const unsub: Unsubscribe[] = [];
  const set = (n: State) => { s = n; subs.forEach((f) => f()); };
  const err = (e: unknown) => onError(e instanceof Error ? e : new Error(String(e)));
  const clean = <T,>(o: T): T => JSON.parse(JSON.stringify(o));
  const brandOf = (kind: "ideas" | "posts" | "threads", id: string) => (s[kind] as { id: string; brandId: string }[]).find((x) => x.id === id)?.brandId;

  const replaceBrandDocs = <K extends "ideas" | "posts" | "threads">(kind: K, brandId: string, docs: State[K]) =>
    set({ ...s, [kind]: [...(s[kind] as { brandId: string }[]).filter((x) => x.brandId !== brandId), ...(docs as unknown[])] as State[K] });

  // Approvers may only list posts waiting on them (rules require the same filter) and never read ideas or threads.
  const APPROVER_VISIBLE = ["ready_for_client", "approved", "changes_requested", "scheduled", "published"];
  // Scored trends live per brand (server job); merge them by trend id so each brand's fit/why sits on one TrendItem.
  const liveTrends: Record<string, TrendItem[]> = {};
  const mergeTrends = () => {
    const by = new Map<string, TrendItem>();
    for (const list of Object.values(liveTrends)) for (const t of list) { const c = by.get(t.id); by.set(t.id, c ? { ...c, fit: { ...c.fit, ...t.fit }, why: { ...c.why, ...t.why }, filteredFor: [...new Set([...(c.filteredFor ?? []), ...(t.filteredFor ?? [])])] } : t); }
    if (by.size > 0) set({ ...s, trends: [...by.values()] });
  };
  const watchBrand = (id: string) => {
    if (role !== "approver") unsub.push(onSnapshot(collection(db, `brands/${id}/trends`), (snap) => {
      liveTrends[id] = snap.docs.map((d) => { const x = d.data() as TrendItem & { hidden?: boolean }; return { ...x, id: d.id, filteredFor: x.hidden ? [id] : x.filteredFor }; });
      mergeTrends();
    }, err));
    const kinds = role === "approver" ? (["posts"] as const) : (["ideas", "posts", "threads"] as const);
    for (const kind of kinds) {
      const col = collection(db, `brands/${id}/${kind}`);
      const q = role === "approver" ? query(col, where("state", "in", APPROVER_VISIBLE)) : col;
      unsub.push(onSnapshot(q, (snap) => replaceBrandDocs(kind, id, snap.docs.map((d) => ({ ...d.data(), id: d.id, brandId: id })) as never), err));
    }
  };
  const first: Promise<void>[] = [];
  if (brandIds === "all") {
    first.push(new Promise<void>((res) => {
      const seen = new Set<string>();
      unsub.push(onSnapshot(collection(db, "brands"), (q) => {
        set({ ...s, brands: q.docs.map((d) => ({ ...d.data(), id: d.id }) as Brand) });
        q.docs.forEach((d) => { if (!seen.has(d.id)) { seen.add(d.id); watchBrand(d.id); } });
        res();
      }, (e) => { err(e); res(); }));
    }));
  } else {
    for (const id of brandIds) {
      first.push(new Promise<void>((res) => {
        unsub.push(onSnapshot(doc(db, `brands/${id}`), (d) => {
          if (d.exists()) set({ ...s, brands: [...s.brands.filter((b) => b.id !== id), { ...d.data(), id } as Brand] });
          res();
        }, (e) => { err(e); res(); }));
      }));
      watchBrand(id);
    }
  }

  return {
    ready: Promise.all(first).then(() => undefined),
    dispose: () => unsub.forEach((u) => u()),
    get: () => s,
    subscribe: (fn) => (subs.add(fn), () => { subs.delete(fn); }),
    addIdea(brandId, title, source = "you") {
      const ref = doc(collection(db, `brands/${brandId}/ideas`));
      const idea: Idea = { id: ref.id, brandId, title, source, note: "Just added" };
      setDoc(ref, clean({ ...idea })).catch(err);
      return idea;
    },
    toggleSaved(id) {
      const brandId = brandOf("ideas", id); const cur = s.ideas.find((i) => i.id === id);
      if (brandId && cur) updateDoc(doc(db, `brands/${brandId}/ideas/${id}`), { saved: !cur.saved }).catch(err);
    },
    setPostState(id, to: PostState) {
      const brandId = brandOf("posts", id); const p = s.posts.find((x) => x.id === id);
      if (!brandId || !p) return;
      const n = transition(p, to);
      // Send only what changed: an approver's rule allows exactly state, approvedAt and comments.
      const patch: Record<string, unknown> = { state: n.state };
      if ((n.approvedAt ?? null) !== (p.approvedAt ?? null)) patch.approvedAt = n.approvedAt ?? null;
      if ((n.editedAt ?? null) !== (p.editedAt ?? null)) patch.editedAt = n.editedAt ?? null;
      updateDoc(doc(db, `brands/${brandId}/posts/${id}`), patch).catch(err);
    },
    patchPost(id, patch: Partial<Post>) {
      const brandId = brandOf("posts", id); const p = s.posts.find((x) => x.id === id);
      if (!brandId || !p) return;
      const n = editPost(p, patch);
      updateDoc(doc(db, `brands/${brandId}/posts/${id}`), clean({ ...patch, state: n.state, approvedAt: n.approvedAt ?? null, editedAt: n.editedAt })).catch(err);
    },
    addPostComment(id, atSec, text, by) {
      const brandId = brandOf("posts", id); const p = s.posts.find((x) => x.id === id);
      if (brandId && p) updateDoc(doc(db, `brands/${brandId}/posts/${id}`), { comments: [...(p.comments ?? []), { atSec, text, by }] }).catch(err);
    },
    deletePerson(brandId, person) {
      const gone = s.threads.filter((t) => t.brandId === brandId && t.person === person);
      for (const t of gone) deleteDoc(doc(db, `brands/${brandId}/threads/${t.id}`)).catch(err);
      return gone.length;
    },
    markThreadHandled(id) {
      const brandId = brandOf("threads", id);
      if (brandId) updateDoc(doc(db, `brands/${brandId}/threads/${id}`), { handled: true } satisfies Partial<Thread>).catch(err);
    },
    addBrand(brand) { setDoc(doc(db, `brands/${brand.id}`), clean(brand)).catch(err); },
    updateBrand(id, patch) { updateDoc(doc(db, `brands/${id}`), clean(patch)).catch(err); },
  };
}
