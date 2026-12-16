"use client";

// A failure to load the Divisão shows "Não foi possível carregar. Tentar de novo." and
// "Tentar de novo" reads it again (NFR13.2, NFR7.14).
import { ScreenError } from "../ScreenError";

export default function SplitError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ScreenError title="Divisão" error={error} retry={retry} />;
}
