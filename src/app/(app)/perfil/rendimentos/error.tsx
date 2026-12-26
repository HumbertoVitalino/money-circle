"use client";

// R3: a failure to load shows the error with "Tentar de novo". Only the framework's opaque
// digest is shown, never the error message (NFR13.2).
import { BackLink } from "../../PanelLink";
import { ScreenError } from "../../ScreenError";

export default function IncomeSourcesError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <ScreenError
      title="Rendimentos"
      error={error}
      retry={retry}
      back={<BackLink href="/perfil" label="Perfil" testId="back-link" />}
    />
  );
}
