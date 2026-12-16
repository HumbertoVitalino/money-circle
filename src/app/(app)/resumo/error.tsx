"use client";

// NFR9.22, F2: a failure to load the summary shows "Não foi possível carregar. Tentar de novo."
// in place of the charts, and "Tentar de novo" reads it again.
import { ScreenError } from "../ScreenError";

export default function SummaryError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ScreenError title="Resumo" error={error} retry={retry} />;
}
