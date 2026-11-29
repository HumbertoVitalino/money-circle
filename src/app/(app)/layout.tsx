import type { ReactNode } from "react";
import { AppShell } from "@/ui-kit/AppShell/AppShell";

export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
