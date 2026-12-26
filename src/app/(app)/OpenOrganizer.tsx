"use client";

// Opening one organizer: it becomes the current one and the screen asked for opens (intent 261206,
// R8 and BR6.3). The button is of intent 261220 (FR4.3, FR5.1): the guided steps, the confirmation of
// an accepted invitation and the card "Primeiros passos" lead to a screen of a given organizer.
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { Button, type ButtonProps } from "@/ui-kit/Button/Button";
import type { ActionResult } from "./app-handlers";
import { APP_MESSAGES } from "./messages";

export type SwitchAction = (input: { organizerId: string }) => Promise<ActionResult<void>>;

/** Makes the organizer the current one and opens `path`; answers a message when it failed. */
export function useOpenOrganizer(switchAction: SwitchAction) {
  const router = useRouter();
  return async (organizerId: string, path: string): Promise<string | null> => {
    const result = await switchAction({ organizerId });
    if (!result.ok) {
      return result.correlationId
        ? `${result.message} Código: ${result.correlationId}`
        : result.message;
    }
    router.push(path);
    return null;
  };
}

export function OpenOrganizerButton({
  organizerId,
  path,
  switchAction,
  testId,
  children,
  ...button
}: {
  organizerId: string;
  /** "/inicio", "/divisao" or "/membros". */
  path: string;
  switchAction: SwitchAction;
  testId: string;
  children: ReactNode;
} & Pick<ButtonProps, "variant" | "size" | "block" | "className">) {
  const open = useOpenOrganizer(switchAction);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function go() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      setProblem(await open(organizerId, path));
    } catch {
      setProblem(APP_MESSAGES.unexpected);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button {...button} disabled={busy} data-testid={testId} onClick={() => void go()}>
        {children}
      </Button>
      {problem ? (
        <p
          role="alert"
          className="text-sm font-medium text-destructive"
          data-testid={`${testId}-error`}
        >
          {problem}
        </p>
      ) : null}
    </>
  );
}
