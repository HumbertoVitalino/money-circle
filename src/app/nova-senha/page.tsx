import type { Metadata } from "next";
import { EntryShell } from "@/ui-kit/AppShell/EntryShell";
import { savePassword } from "./actions";
import { NewPasswordForm } from "./NewPasswordForm";

export const metadata: Metadata = { title: "Criar nova senha · Orçabeto" };
export const dynamic = "force-dynamic";

/** F4.4, in the recovery session (the proxy sends a request without session to "Entrar"). */
export default function NewPasswordPage() {
  return (
    <EntryShell>
      <NewPasswordForm saveAction={savePassword} />
    </EntryShell>
  );
}
