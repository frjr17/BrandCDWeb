import type { ReactNode } from "react";
/** Approver scope: no shell, no nav. One centered column, max 430px. */
export default function PhoneLayout({ children }: { children: ReactNode }) {
  return <main id="main" className="mx-auto flex min-h-screen w-full max-w-[430px] flex-col px-4 pb-5 pt-4">{children}</main>;
}
