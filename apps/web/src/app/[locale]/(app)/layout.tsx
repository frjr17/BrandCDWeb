import type { ReactNode } from "react";
import { AppShell } from "@/components/shell";
import { AuthGate } from "@/components/auth-gate";
export default function AppLayout({ children }: { children: ReactNode }) { return <AuthGate><AppShell>{children}</AppShell></AuthGate>; }
