"use client";

// R13 (intent 261206, U6; F1.6): a failure outside the two reads of the screen shows
// "Não foi possível carregar as caixinhas." with "Tentar de novo", which reads it again. Only the
// framework's opaque digest is shown, never the error message (NFR13.2).
import { SAVINGS_TEXTS } from "../messages";
import { BackLink } from "../PanelLink";
import { ScreenError } from "../ScreenError";

export default function SavingsError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <ScreenError
      title="Investimentos"
      error={error}
      retry={retry}
      message={SAVINGS_TEXTS.blockError}
      testId="savings-error-state"
      back={<BackLink href="/painel" label="Voltar ao painel" testId="back-link" />}
    />
  );
}
