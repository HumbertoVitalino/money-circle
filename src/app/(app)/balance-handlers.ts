// The starting wealth and the welcome, server side (intent 261206, U4; F2, F3). Each one checks the
// origin and the session first (guarded), validates its input with a schema at the boundary and is
// logged and measured with its own code (starting_wealth.set with `created`, welcome.defer), never
// with the value typed (BR8.3; NFR7.18). No action takes a person: the balance and the starting
// wealth are always the caller's own (BR8.1).
import { z } from "zod";
import {
  BALANCE_ROUTES,
  deferWelcomeFor,
  setStartingWealthFor,
} from "@/app/_server/personal-balance-use-cases";
import type { StartingWealthV1 } from "@/personal-balance/contracts/personal-balance-port.v1";
import { MAX_STARTING_WEALTH_CENTS } from "@/personal-balance/domain/starting-wealth";
import type { PersonSession } from "@/platform/auth/identity";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { type ActionResult, type AppDeps, fromResult, guarded } from "./app-handlers";
import { balanceMessage } from "./messages";

/** BR1.1: integer cents from 0 to R$ 99.999.999,99, read by parseAmountInput on the screen. */
const wealthInput = z.object({
  amountCents: z.number().int().min(0).max(MAX_STARTING_WEALTH_CENTS),
});

function invalid<T>(reason: string): ActionResult<T> {
  return { ok: false, kind: "validation", reason, message: balanceMessage(reason) };
}

/** The failure with the balance's own texts; never a value in the message. */
function withMessages<T>(result: Result<T>): ActionResult<T> {
  const answer = fromResult(result);
  return answer.ok || !answer.reason || answer.kind === "not_found"
    ? answer
    : { ...answer, message: balanceMessage(answer.reason) };
}

/** F3 (BR1.1, BR1.2): "Salvar" of the Patrimônio section; logged with `created`. */
export function handleSetStartingWealth(
  raw: unknown,
  deps: AppDeps,
): Promise<ActionResult<StartingWealthV1 & { created: boolean }>> {
  return guarded(
    BALANCE_ROUTES.setStartingWealth,
    deps,
    async (identity: PersonSession) => {
      const parsed = wealthInput.safeParse(raw);
      if (!parsed.success) {
        const amount = (raw as { amountCents?: unknown } | null)?.amountCents;
        if (typeof amount === "number" && Number.isInteger(amount)) {
          return invalid(amount < 0 ? "startingWealth.negative" : "startingWealth.tooLarge");
        }
        return invalid("startingWealth.invalid");
      }
      return withMessages(
        await setStartingWealthFor(identity, parsed.data, {
          correlationId: deps.meta.correlationId,
        }),
      );
    },
    {
      fieldsOf: (value) => {
        const result = value as ActionResult<{ created: boolean }>;
        return result.ok ? { created: result.value.created } : {};
      },
    },
  );
}

/** F2 (BR2.3): "Fazer depois" writes the mark once; repeating it changes nothing. */
export function handleDeferWelcome(deps: AppDeps): Promise<ActionResult<void>> {
  return guarded(BALANCE_ROUTES.deferWelcome, deps, async (identity: PersonSession) =>
    withMessages(await deferWelcomeFor(identity, { correlationId: deps.meta.correlationId })),
  );
}
