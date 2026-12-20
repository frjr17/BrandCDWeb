"use client";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { onAuthStateChanged, signOut as fbSignOut, type User } from "firebase/auth";
import type { Role } from "@brandcd/domain";
import { parseClaims } from "./claims";
import { firebase } from "./firebase/client";
import { authRequired } from "./firebase/config";

export type Session =
  | { status: "disabled" }                                   // auth not required: mock mode (demo and tests)
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "noAccess"; user: User }                       // signed in, but no Brand CD claims yet
  | { status: "ready"; user: User; role: Role; brandIds: string[] | "all" };

const Ctx = createContext<{ session: Session; signOut: () => Promise<void> }>({ session: { status: "disabled" }, signOut: async () => {} });
export const useSession = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>(authRequired ? { status: "loading" } : { status: "disabled" });
  useEffect(() => {
    if (!authRequired) return;
    return onAuthStateChanged(firebase().auth, async (user) => {
      if (!user) return setSession({ status: "signedOut" });
      setSession({ status: "loading" }); // until the claims arrive, never keep showing "signedOut": the gate would bounce a fresh sign-in back to /login
      const t = await user.getIdTokenResult(true); // force refresh so freshly granted claims show up
      const c = parseClaims(t.claims);
      setSession(c ? { status: "ready", user, ...c } : { status: "noAccess", user });
    });
  }, []);
  const value = useMemo(() => ({ session, signOut: () => fbSignOut(firebase().auth) }), [session]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
