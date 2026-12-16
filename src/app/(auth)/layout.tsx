import type { ReactNode } from "react";
import { EntryShell } from "@/ui-kit/AppShell/EntryShell";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <EntryShell>{children}</EntryShell>;
}
