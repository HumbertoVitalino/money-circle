"use client";

// R10 and R12 (intent 261206, U5; NFR3.42, NFR9.22): a failure to read the cards or an invoice
// shows "Não foi possível carregar." with "Tentar de novo", which reads it again. Only the
// framework's opaque digest is shown, never the error message (NFR13.2).
import { ScreenError } from "../ScreenError";

export default function CardsError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ScreenError title="Cartões" error={error} retry={retry} testId="cards-error-state" />;
}
