"use client";
import { useEffect, useMemo, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { RepoProvider } from "@/lib/providers";
import { useSession } from "@/lib/auth";
import { firebase } from "@/lib/firebase/client";
import { createFirestoreRepo } from "@/lib/firebase/firestore-repo";
import { Button } from "./ui";

function Live({ children, role, brandIds }: { children: ReactNode; role: "owner" | "editor" | "approver"; brandIds: string[] | "all" }) {
  const repo = useMemo(() => createFirestoreRepo(firebase().db, brandIds, console.error, role), [brandIds, role]);
  useEffect(() => () => repo.dispose(), [repo]);
  return <RepoProvider repo={repo}>{children}</RepoProvider>;
}

/** With NEXT_PUBLIC_AUTH_REQUIRED=1 the workspace needs a signed-in member and reads from Firestore; otherwise it is the mock demo. */
export function AuthGate({ children }: { children: ReactNode }) {
  const t = useTranslations("auth");
  const { session, signOut } = useSession();
  const router = useRouter();
  useEffect(() => { if (session.status === "signedOut") router.replace("/login"); }, [session.status, router]);
  if (session.status === "disabled") return <>{children}</>;
  if (session.status === "loading" || session.status === "signedOut") return <p role="status" className="p-10 text-muted">{t("loading")}</p>;
  if (session.status === "noAccess") {
    return (
      <div className="mx-auto flex max-w-md flex-col gap-4 p-10">
        <h1 className="m-0 text-2xl">{t("noAccessTitle")}</h1>
        <p className="m-0 text-muted">{t("noAccessBody", { email: session.user.email ?? "" })}</p>
        <Button onClick={signOut}>{t("signOut")}</Button>
      </div>
    );
  }
  return <Live role={session.role} brandIds={session.brandIds}>{children}</Live>;
}
