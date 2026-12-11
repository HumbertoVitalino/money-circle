// The layout of the signed-in screens. Work 261209-usability-quick-wins (FR2.1, FR2.3): the
// fixed bottom navigation bar after the central column; the screens outside this group (sign in,
// create account, password recovery, "Antes de começar", welcome, invitation, legal texts) do not
// get it, and BottomNav hides itself on the detail of a transaction.
import type { ReactNode } from "react";
import { AppShell } from "@/ui-kit/AppShell/AppShell";
import { BottomNav } from "@/ui-kit/BottomNav/BottomNav";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AppShell>{children}</AppShell>
      <BottomNav />
    </>
  );
}
