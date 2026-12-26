"use client";

// "Sair e entrar com outra conta" (intent 261220; FR4.5), for an invitation sent to another email.
// Signing out removes only the cookies of the session: the invitation stays in its own, so the page
// read again shows it open, with "Já tenho conta", and the right account accepts it right after.
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ActionResult } from "@/app/(app)/app-handlers";
import { APP_MESSAGES } from "@/app/(app)/messages";
import { Button } from "@/ui-kit/Button/Button";

export function SwitchAccount({
  signOutAction,
}: {
  signOutAction: () => Promise<ActionResult<null>>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function leave() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const result = await signOutAction();
      if (result.ok) router.refresh();
      else setProblem(result.message);
    } catch {
      setProblem(APP_MESSAGES.unexpected);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        variant="accent"
        size="lg"
        block
        disabled={busy}
        data-testid="invitation-switch-account"
        onClick={() => void leave()}
      >
        {busy ? "Saindo…" : "Sair e entrar com outra conta"}
      </Button>
      {problem ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {problem}
        </p>
      ) : null}
    </>
  );
}
