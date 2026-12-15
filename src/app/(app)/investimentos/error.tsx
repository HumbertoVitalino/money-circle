"use client";

// R13 (intent 261206, U6; F1.6): a failure outside the two reads of the screen shows
// "Não foi possível carregar as caixinhas." with "Tentar de novo", which reads it again. Only the
// framework's opaque digest is shown, never the error message (NFR13.2).
import { ErrorState } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { SAVINGS_TEXTS } from "../messages";

export default function SavingsError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest =
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string"
      ? error.digest
      : undefined;
  return (
    <div className="pt-6" data-testid="savings-error-state">
      <ThemeToggle className="justify-end" />
      <ErrorState
        message={SAVINGS_TEXTS.blockError}
        onRetry={retry}
        detail={digest ? `Código: ${digest}` : undefined}
      />
    </div>
  );
}
