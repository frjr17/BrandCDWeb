"use client";
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { createMemoryRepo, type Brand, type Repo, type State } from "@brandcd/domain";
import { BRANDCD_KIT, deriveTheme, luminance, toCssVars } from "@brandcd/tokens";

const RepoCtx = createContext<Repo | null>(null);
export function RepoProvider({ children, repo }: { children: ReactNode; repo?: Repo }) {
  const [r] = useState(() => repo ?? createMemoryRepo());
  return <RepoCtx.Provider value={r}>{children}</RepoCtx.Provider>;
}
export function useRepo(): Repo {
  const r = useContext(RepoCtx);
  if (!r) throw new Error("RepoProvider missing");
  return r;
}
export function useData(): State {
  const r = useRepo();
  return useSyncExternalStore(r.subscribe, r.get, r.get);
}

export type Motion = "bold" | "calm";
type Workspace = { look: boolean; setLook: (v: boolean) => void; motion: Motion; setMotion: (m: Motion) => void };
const WsCtx = createContext<Workspace>({ look: false, setLook: () => {}, motion: "bold", setMotion: () => {} });
export const useWorkspace = () => useContext(WsCtx);

/** The brand in the URL (`/b/[brand]/...`), if any. */
export function useCurrentBrand(): Brand | undefined {
  const params = useParams<{ brand?: string }>();
  const { brands } = useData();
  return brands.find((b) => b.id === params?.brand);
}

export function useTheme() {
  const brand = useCurrentBrand();
  const { look } = useWorkspace();
  return useMemo(() => {
    const kit = look && brand ? brand.theme : BRANDCD_KIT;
    const d = deriveTheme(kit);
    return { ...d, dark: luminance(d.tokens.bg) < 0.5, kitId: kit.id };
  }, [look, brand]);
}

/** True when animations should run: the person's motion setting is not "calm" and the system does not ask for reduced motion. */
export function useBoldMotion(): boolean {
  const { motion } = useWorkspace();
  const reduced = useSyncExternalStore(
    (fn) => { const m = window.matchMedia("(prefers-reduced-motion: reduce)"); m.addEventListener("change", fn); return () => m.removeEventListener("change", fn); },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  return motion === "bold" && !reduced;
}

/**
 * Progressive loading. Real data arrives per section; `?loading=demo` staggers sections on purpose
 * so the skeletons can be seen against the in-memory repo. Returns true when section `index` may show.
 */
export function useSectionReady(index: number): boolean {
  const demo = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("loading") === "demo",
    () => false,
  );
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!demo) return;
    const id = window.setTimeout(() => setDone(true), 350 + index * 280 + (index % 3) * 120);
    return () => window.clearTimeout(id);
  }, [demo, index]);
  return !demo || done;
}

/** Applies the active brand's tokens as CSS variables to everything inside. */
export function ThemeScope({ children }: { children: ReactNode }) {
  const [look, setLook] = useState(false);
  const [motion, setMotion] = useState<Motion>("bold");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("look");
    const saved = q ? q === "brand" : window.localStorage.getItem("bd-look") === "1";
    setLook(saved);
    if (window.localStorage.getItem("bd-motion") === "calm") setMotion("calm");
  }, []);
  const ws = useMemo<Workspace>(() => ({
    look, setLook: (v) => { setLook(v); window.localStorage.setItem("bd-look", v ? "1" : "0"); },
    motion, setMotion: (m) => { setMotion(m); window.localStorage.setItem("bd-motion", m); },
  }), [look, motion]);
  return <WsCtx.Provider value={ws}><Themed>{children}</Themed></WsCtx.Provider>;
}
function Themed({ children }: { children: ReactNode }) {
  const { tokens, dark, kitId } = useTheme();
  useEffect(() => {
    const vars = toCssVars(tokens);
    for (const [k, v] of Object.entries(vars)) document.documentElement.style.setProperty(k, v);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    document.documentElement.dataset.brand = kitId;
  }, [tokens, dark, kitId]);
  const { motion } = useWorkspace();
  const style = { ...toCssVars(tokens), colorScheme: dark ? "dark" : "light" } as CSSProperties;
  return <div data-brand={kitId} data-motion={motion} style={style} className="min-h-screen bg-bg text-ink">{children}</div>;
}
