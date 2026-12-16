"use client";

// R12 (intent 261206, U5; NFR3.42, NFR9.22): its own boundary, so a failure of the invoice keeps
// the rest of the app; "Tentar de novo" reads it again. Only the framework's opaque digest is
// shown, never the error message (NFR13.2).
import { ScreenError } from "../../../ScreenError";

export default function InvoiceError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ScreenError title="Fatura" error={error} retry={retry} testId="invoice-error-state" />;
}
