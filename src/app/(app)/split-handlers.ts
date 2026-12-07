// The Divisão, server side (U6; intent 261206 U1): another month, the consent, the visibility and
// the consent withdrawal. The income itself is recorded in Perfil > Rendimentos. Each one checks
// the origin and the session first (the proxy already checks the origin, NFR14.2, NFR14.7),
// validates its input with a schema at the boundary and is logged and measured with its own code
// (split.view, split.consent, income.visibility, income.consent_withdraw), never with an income,
// a proportion, a share, a name or an id (NFR7.14, NFR13.13; intent 261206 NFR7.3).
import { z } from "zod";
import {
  chooseVisibilityFor,
  giveConsentFor,
  loadSplitMonthFor,
  SPLIT_ROUTES,
  withdrawConsentFor,
} from "@/app/_server/income-split-use-cases";
import type { SplitView } from "@/income-split/application/read-split";
import type { IncomeVisibility } from "@/income-split/domain/income";
import type { PersonSession } from "@/platform/auth/identity";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { type ActionResult, type AppDeps, fromResult, guarded } from "./app-handlers";
import { splitMessage } from "./messages";

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const visibility = z.enum(["proportion", "amount"]);
const organizer = z.object({ organizerId: z.uuid() });
const monthInput = organizer.extend({ month });
const visibilityInput = organizer.extend({ visibility });

const invalidInput = {
  ok: false,
  kind: "validation",
  reason: "input",
  message: splitMessage("input"),
} as const;

/** The failure with the Divisão's own texts; never a value in the message. */
function withMessages<T>(result: Result<T>): ActionResult<T> {
  const answer = fromResult(result);
  return answer.ok || !answer.reason || answer.kind === "not_found"
    ? answer
    : { ...answer, message: splitMessage(answer.reason) };
}

function handle<Input, T>(
  route: string,
  schema: z.ZodType<Input>,
  run: (session: PersonSession, input: Input, correlationId: string) => Promise<Result<T>>,
) {
  return (raw: unknown, deps: AppDeps): Promise<ActionResult<T>> =>
    guarded(route, deps, async (identity) => {
      const parsed = schema.safeParse(raw);
      if (!parsed.success) return invalidInput;
      return withMessages(await run(identity, parsed.data, deps.meta.correlationId));
    });
}

/** F2: "<", ">" and "Tentar de novo" of the Divisão. */
export const handleSplitMonth = handle<z.infer<typeof monthInput>, SplitView>(
  SPLIT_ROUTES.view,
  monthInput,
  (session, input, correlationId) => loadSplitMonthFor(session, input, { correlationId }),
);

/** F6, BR3.1: "Usar minha renda nesta Divisão" (the consent, with "só a proporção"). */
export const handleGiveConsent = handle<z.infer<typeof organizer>, { created: boolean }>(
  SPLIT_ROUTES.consent,
  organizer,
  (session, input, correlationId) => giveConsentFor(session, input, { correlationId }),
);

/** F8, BR3.2: "Só a proporção" or "O valor". */
export const handleChooseVisibility = handle<
  z.infer<typeof visibilityInput>,
  { visibility: IncomeVisibility }
>(SPLIT_ROUTES.visibility, visibilityInput, (session, input, correlationId) =>
  chooseVisibilityFor(session, input, { correlationId }),
);

/** F6: "Parar de usar minha renda", after the confirmation. */
export const handleWithdrawConsent = handle<z.infer<typeof organizer>, { frozenMonths: number }>(
  SPLIT_ROUTES.withdraw,
  organizer,
  (session, input, correlationId) => withdrawConsentFor(session, input, { correlationId }),
);
