"use client";

// F1, FR10.3: a failure to load shows the error with "Tentar de novo". Only the framework's
// opaque digest is shown, never the error message (NFR13.2). The name of the organizer is not known
// here, so the way back is the Perfil, where the categories are opened from.
import { BackLink } from "../../PanelLink";
import { ScreenError } from "../../ScreenError";

export default function CategoriesError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <ScreenError
      title="Categorias"
      error={error}
      retry={retry}
      back={<BackLink href="/perfil" label="Perfil" testId="back-link" />}
    />
  );
}
