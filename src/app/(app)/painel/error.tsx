"use client";

// The panel's page failed as a whole (its blocks fail one by one inside it): the error in place of
// the page, with "Tentar de novo". Only the framework's opaque digest is shown, never the error
// message (NFR13.2).
import { ErrorState } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";

export default function PanelError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest =
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string"
      ? error.digest
      : undefined;
  return (
    <div className="pt-6">
      <ThemeToggle className="justify-end" />
      <ErrorState
        message="Não foi possível carregar o painel."
        onRetry={retry}
        detail={digest ? `Código: ${digest}` : undefined}
      />
    </div>
  );
}
