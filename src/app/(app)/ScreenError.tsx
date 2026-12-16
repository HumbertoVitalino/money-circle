"use client";

// The failure of a signed-in screen (NFR9.22, FR10.3; intent 261214, U4, FR6.1): the title of the
// screen stays on top with the theme button, and the error card takes the place of the content,
// with "Tentar de novo", which reads it again. Only the framework's opaque digest is shown, never
// the error message (NFR13.2).
import type { ReactNode } from "react";
import { ErrorState } from "@/ui-kit/States/States";
import { ScreenHeader } from "./ScreenHeader";

function digestOf(error: unknown): string | undefined {
  return typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string"
    ? error.digest
    : undefined;
}

export function ScreenError({
  title,
  error,
  retry,
  message,
  testId,
  back,
}: {
  title: string;
  error: unknown;
  retry: () => void;
  message?: string;
  testId?: string;
  /** The BackLink of a screen that has one, so the way back stays when it fails. */
  back?: ReactNode;
}) {
  const digest = digestOf(error);
  return (
    <div data-testid={testId}>
      {back}
      <ScreenHeader title={title} underBackLink={Boolean(back)} />
      <ErrorState
        message={message}
        onRetry={retry}
        detail={digest ? `Código: ${digest}` : undefined}
      />
    </div>
  );
}
