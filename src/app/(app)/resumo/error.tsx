"use client";

// NFR9.22, F2: a failure to load the summary shows "Não foi possível carregar. Tentar de novo."
// in place of the charts, and "Tentar de novo" reads it again. Only the framework's opaque digest
// is shown, never the error message (NFR13.2).
import { ErrorState } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";

export default function SummaryError({ error, retry }: { error: unknown; retry: () => void }) {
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
      <ErrorState onRetry={retry} detail={digest ? `Código: ${digest}` : undefined} />
    </div>
  );
}
