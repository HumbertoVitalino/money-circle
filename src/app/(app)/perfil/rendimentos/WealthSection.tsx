"use client";

// The "Patrimônio" section of Perfil > Rendimentos (intent 261206, U4; R3, F3, BR1.1 to BR1.3):
// "Quanto você tem hoje" with [Editar], or [Informar] before the first time, and "Seu saldo começa
// em …". No month field: the balance starts in the month the value is first informed (BR1.2);
// changing it recalculates every month since then, and the form says so before saving (BR1.3).
// The panel's [Informar] arrives here through "#patrimonio".
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import type { StartingWealthV1 } from "@/personal-balance/contracts/personal-balance-port.v1";
import { formatBRL } from "@/shared-kernel/format-brl";
import { Button } from "@/ui-kit/Button/Button";
import { startsInText } from "@/ui-kit/PersonBalanceCard/balance-lines";
import {
  StartingWealthForm,
  type StartingWealthFormResult,
} from "@/ui-kit/StartingWealthForm/StartingWealthForm";
import { Toast } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../../app-handlers";
import { APP_MESSAGES, BALANCE_TOASTS } from "../../messages";

export interface WealthSectionProps {
  /** Null before the first time, or when it could not be read (`failed`). */
  wealth: StartingWealthV1 | null;
  /** The value could not be read: the section says so instead of offering [Informar]. */
  failed?: boolean;
  saveAction: (input: {
    amountCents: number;
  }) => Promise<ActionResult<StartingWealthV1 & { created: boolean }>>;
}

export const WEALTH_LOAD_FAILED = "Não foi possível carregar o patrimônio.";

export function WealthSection({ wealth, failed = false, saveAction }: WealthSectionProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const dismiss = useCallback(() => setToast(null), []);

  async function save(amountCents: number): Promise<StartingWealthFormResult> {
    try {
      const result = await saveAction({ amountCents });
      if (result.ok) return { ok: true };
      return {
        ok: false,
        message: result.message,
        field: result.kind === "validation" ? "amount" : undefined,
        correlationId: result.correlationId,
      };
    } catch {
      return { ok: false, message: APP_MESSAGES.unexpected };
    }
  }

  return (
    <section
      id="patrimonio"
      aria-labelledby="wealth-title"
      data-testid="wealth-section"
      className="flex scroll-mt-6 flex-col gap-3"
    >
      <h2 id="wealth-title" className="type-section">
        Patrimônio
      </h2>
      {failed ? (
        <div
          role="alert"
          data-testid="wealth-error"
          className="flex flex-col gap-3 rounded-card bg-card p-4"
        >
          <p className="type-body">{WEALTH_LOAD_FAILED}</p>
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            data-testid="wealth-retry"
            onClick={() => router.refresh()}
          >
            Tentar de novo
          </Button>
        </div>
      ) : (
        <div className="rounded-card bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p className="type-body text-muted-foreground">Quanto você tem hoje</p>
            {wealth ? (
              <p
                data-testid="wealth-amount"
                className="text-base font-bold whitespace-nowrap tabular-nums"
              >
                {formatBRL(wealth.amountCents)}
              </p>
            ) : null}
            <Button
              ref={openRef}
              variant="outline"
              size="sm"
              data-testid={wealth ? "wealth-edit" : "wealth-inform"}
              onClick={() => setOpen(true)}
            >
              {wealth ? "Editar" : "Informar"}
            </Button>
          </div>
          {wealth ? (
            <p data-testid="wealth-start" className="pt-2 type-caption text-muted-foreground">
              {startsInText(wealth.startMonth)}
            </p>
          ) : null}
        </div>
      )}
      {open ? (
        <StartingWealthForm
          current={wealth}
          save={save}
          onSaved={() => {
            setToast(BALANCE_TOASTS.wealthSaved);
            router.refresh();
          }}
          onClose={() => setOpen(false)}
          returnFocus={() => openRef.current?.focus()}
        />
      ) : null}
      <Toast message={toast} onDismiss={dismiss} />
    </section>
  );
}
