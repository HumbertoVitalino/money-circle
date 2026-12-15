"use client";

// F2.5: the activation failed and was rolled back. "Tentar de novo" repeats it; the next
// sign-in would repeat it too, because activatedAt is still empty.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ErrorState } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import type { ActionResult } from "../app-handlers";
import { APP_MESSAGES } from "../messages";

export function SpaceNotReady({
  retryAction,
}: {
  retryAction: () => Promise<ActionResult<{ activated: boolean }>>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [detail, setDetail] = useState<string | undefined>();

  return (
    <div data-testid="space-not-ready" className="pt-6">
      <ThemeToggle className="justify-end" />
      <ErrorState
        message={APP_MESSAGES.spaceNotReady}
        actionLabel={pending ? "Preparando…" : "Tentar de novo"}
        detail={detail}
        onRetry={() =>
          startTransition(async () => {
            const result = await retryAction();
            if (result.ok) router.refresh();
            else
              setDetail(result.correlationId ? `Código: ${result.correlationId}` : result.message);
          })
        }
      />
    </div>
  );
}
