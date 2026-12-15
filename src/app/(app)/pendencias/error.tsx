"use client";

// R7 "Erro": the Pendências could not load; [Tentar de novo] reads them again. Only the
// framework's opaque digest is shown, never the error message (NFR13.2).
import { ErrorState } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";

export default function PendingError({ error, retry }: { error: unknown; retry: () => void }) {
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
        message="Não foi possível carregar as pendências."
        onRetry={retry}
        detail={digest ? `Código: ${digest}` : undefined}
      />
    </div>
  );
}
