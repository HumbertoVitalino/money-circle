"use client";

// R7 "Erro": the Pendências could not load; [Tentar de novo] reads them again (NFR13.2).
import { ScreenError } from "../ScreenError";

export default function PendingError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <ScreenError
      title="Pendências"
      message="Não foi possível carregar as pendências."
      error={error}
      retry={retry}
    />
  );
}
