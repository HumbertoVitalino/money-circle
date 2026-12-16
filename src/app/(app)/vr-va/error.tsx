"use client";

// R14 (intent 261206, U7): a failure outside the two reads of the screen shows
// "Não foi possível carregar os benefícios." with "Tentar de novo", which reads it again. Only the
// framework's opaque digest is shown, never the error message (NFR13.2).
import { BENEFITS_TEXTS } from "../messages";
import { BackLink } from "../PanelLink";
import { ScreenError } from "../ScreenError";

export default function BenefitsError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <ScreenError
      title={BENEFITS_TEXTS.title}
      error={error}
      retry={retry}
      message={BENEFITS_TEXTS.blockError}
      testId="benefits-error-state"
      back={<BackLink href="/painel" label="Voltar ao painel" testId="back-link" />}
    />
  );
}
