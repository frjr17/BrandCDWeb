import { BRANDS, IDEAS, MEMBERS, POSTS, PROPOSALS, THREADS, TRENDS, TODAY } from "./seed";
import { transition, edit as editPost } from "./post-state";
import type { Brand, Idea, Member, Post, PostState, Proposal, Thread, TrendItem } from "./types";

export type State = {
  today: string; brands: Brand[]; members: Member[]; ideas: Idea[]; proposals: Proposal[]; posts: Post[]; threads: Thread[]; trends: TrendItem[];
};
export const initialState = (): State => structuredClone({ today: TODAY, brands: BRANDS, members: MEMBERS, ideas: IDEAS, proposals: PROPOSALS, posts: POSTS, threads: THREADS, trends: TRENDS });

/**
 * Repository seam (D3): the UI only talks to `Repo`. The in-memory implementation
 * backs P1 and tests; a Firestore implementation replaces it in P2 without UI changes.
 */
export interface Repo {
  get(): State;
  subscribe(fn: () => void): () => void;
  addIdea(brandId: string, title: string, source?: Idea["source"]): Idea;
  toggleSaved(ideaId: string): void;
  setPostState(postId: string, to: PostState): void;
  patchPost(postId: string, patch: Partial<Post>): void;
  addPostComment(postId: string, atSec: number, text: string, by: string): void;
  markThreadHandled(threadId: string): void;
  /** Erases every conversation with one person of a brand (data deletion request). */
  deletePerson(brandId: string, person: string): number;
  addBrand(brand: Brand): void;
  updateBrand(brandId: string, patch: Partial<Brand>): void;
}

export function createMemoryRepo(seed: State = initialState()): Repo {
  let s = seed;
  const subs = new Set<() => void>();
  const set = (next: State) => { s = next; subs.forEach((f) => f()); };
  let n = 100;
  return {
    get: () => s,
    subscribe: (fn) => (subs.add(fn), () => { subs.delete(fn); }),
    addIdea(brandId, title, source = "you") {
      const idea: Idea = { id: `i${++n}`, brandId, title, source, note: "Just added" };
      set({ ...s, ideas: [idea, ...s.ideas] });
      return idea;
    },
    toggleSaved(id) { set({ ...s, ideas: s.ideas.map((i) => (i.id === id ? { ...i, saved: !i.saved } : i)) }); },
    setPostState(id, to) { set({ ...s, posts: s.posts.map((p) => (p.id === id ? transition(p, to) : p)) }); },
    patchPost(id, patch) { set({ ...s, posts: s.posts.map((p) => (p.id === id ? editPost(p, patch) : p)) }); },
    addPostComment(id, atSec, text, by) {
      set({ ...s, posts: s.posts.map((p) => (p.id === id ? { ...p, comments: [...(p.comments ?? []), { atSec, text, by }] } : p)) });
    },
    deletePerson(brandId, person) {
      const gone = s.threads.filter((t) => t.brandId === brandId && t.person === person);
      if (gone.length) set({ ...s, threads: s.threads.filter((t) => !gone.includes(t)) });
      return gone.length;
    },
    markThreadHandled(id) { set({ ...s, threads: s.threads.map((t) => (t.id === id ? { ...t, handled: true } : t)) }); },
    addBrand(brand) { set({ ...s, brands: [...s.brands, brand] }); },
    updateBrand(id, patch) { set({ ...s, brands: s.brands.map((b) => (b.id === id ? { ...b, ...patch } : b)) }); },
  };
}
