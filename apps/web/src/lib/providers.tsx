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

type Workspace = { look: boolean; setLook: (v: boolean) => void };
const WsCtx = createContext<Workspace>({ look: false, setLook: () => {} });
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

/** Applies the active brand's tokens as CSS variables to everything inside. */
export function ThemeScope({ children }: { children: ReactNode }) {
  const [look, setLook] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("look");
    const saved = q ? q === "brand" : window.localStorage.getItem("bd-look") === "1";
    setLook(saved);
  }, []);
  const ws = useMemo<Workspace>(() => ({ look, setLook: (v) => { setLook(v); window.localStorage.setItem("bd-look", v ? "1" : "0"); } }), [look]);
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
  const style = { ...toCssVars(tokens), colorScheme: dark ? "dark" : "light" } as CSSProperties;
  return <div data-brand={kitId} style={style} className="min-h-screen bg-bg text-ink">{children}</div>;
}
