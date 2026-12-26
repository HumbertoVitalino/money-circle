"use client";

// R6 "Erro": the list could not load; [Tentar de novo] reads it again (NFR13.2).
import { ScreenError } from "../../ScreenError";

export default function MonthExpensesError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <ScreenError
      title="Gastos do mês"
      message="Não foi possível carregar os gastos."
      error={error}
      retry={retry}
    />
  );
}
