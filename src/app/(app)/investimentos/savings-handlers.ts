// The Investimentos screen, server side (intent 261206, U6: R13 and the "Investimentos" block; F1
// to F7). Each action checks the origin and the session first (guarded, isSameOrigin), validates
// the input at the boundary with zod, and is logged and measured with its savings.* code and the
// ids of the box and of the movement, never a name or a value (NFR7.27, NFR7.28). No action
// receives a person identifier (BR3.1). Amounts arrive as the text the person typed in reais and
// become integer cents by parseAmountInput; the domain checks their range.
import { z } from "zod";
import {
  archiveBoxFor,
  createBoxFor,
  deleteMovementFor,
  investFor,
  loadBoxMovementsFor,
  loadBoxValueFor,
  loadStartMonthFor,
  redeemFor,
  renameBoxFor,
  restoreBoxFor,
  SAVINGS_ROUTES,
  updateBoxValueFor,
} from "@/app/_server/savings-use-cases";
import type { Identity, PersonSession } from "@/platform/auth/identity";
import type { LogFields } from "@/platform/log/observe";
import type { SavingsBoxV1, SavingsMovementPageV1 } from "@/savings/contracts/savings-port.v1";
import { parseAmountInput } from "@/shared-kernel/amount-input";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { formatBRL } from "@/shared-kernel/format-brl";
import { type ActionResult, type AppDeps, fromResult, guarded } from "../app-handlers";
import { savingsDateMessage, savingsMessage, savingsValueMessage } from "../messages";

// Bounds what reaches the domain, which checks the 40 characters, the amounts and the dates
// (BR1.1, BR1.2, BR1.9).
const name = z.string().max(1_000);
const amount = z.string().max(40);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const boxTarget = z.object({ boxId: z.uuid() });

const createInput = z.object({ name, initialValue: amount.optional() });
const renameInput = boxTarget.extend({ name });
const valueInput = boxTarget.extend({ value: amount });
const movementInput = boxTarget.extend({ amount, occurredOn: date, idempotencyKey: z.uuid() });
const movementTarget = boxTarget.extend({ movementId: z.uuid() });
const movementsInput = boxTarget.extend({
  cursor: z.string().min(1).max(200).nullable().optional(),
});

function invalidInput<T>(): ActionResult<T> {
  return { ok: false, kind: "validation", reason: "input", message: savingsMessage("input") };
}

/** "01/09/2026": the first day of the start month. */
function firstDayText(month: string): string {
  return `01/${month.slice(5, 7)}/${month.slice(0, 4)}`;
}

/**
 * The pt-BR text of a refusal. The texts that name the value of the box or the start of the
 * balance read it again in a new transaction, only for the screen (BR1.6, BR1.9, BR1.10).
 */
async function messageOf(
  reason: string,
  session: PersonSession,
  input: { boxId?: string },
): Promise<string> {
  if ((reason === "redeem.aboveValue" || reason === "movement.wouldGoNegative") && input.boxId) {
    const value = await loadBoxValueFor(session, { boxId: input.boxId });
    if (value !== null) return savingsValueMessage(reason, formatBRL(value));
  }
  if (reason === "date.outOfRange") {
    const start = await loadStartMonthFor(session);
    if (start) return savingsDateMessage(firstDayText(start));
  }
  return savingsMessage(reason);
}

/**
 * The frame of every Savings action: the input parsed by `schema`, the ids of the box and of the
 * movement on the line, and the reason of a refusal turned into its pt-BR text. A NOT_FOUND keeps
 * the text of its reason ("Esse movimento já tinha sido apagado.", "Não encontrado.").
 */
function handle<Input extends object, Output>(
  route: string,
  schema: z.ZodType<Input>,
  run: (session: PersonSession, input: Input) => Promise<Result<Output>>,
  fieldsOf?: (value: Output) => LogFields,
) {
  return (raw: unknown, deps: AppDeps): Promise<ActionResult<Output>> => {
    const parsed = schema.safeParse(raw);
    const input = parsed.success ? parsed.data : null;
    const ids = (input ?? {}) as { boxId?: unknown; movementId?: unknown };
    const boxId = typeof ids.boxId === "string" ? ids.boxId : undefined;
    const fields: LogFields = {};
    if (boxId) fields.boxId = boxId;
    if (typeof ids.movementId === "string") fields.movementId = ids.movementId;
    return guarded(
      route,
      deps,
      async (identity: Identity) => {
        if (input === null) return invalidInput<Output>();
        const answer = fromResult(await run(identity, input));
        if (answer.ok || !answer.reason) return answer;
        return { ...answer, message: await messageOf(answer.reason, identity, { boxId }) };
      },
      {
        fields,
        fieldsOf: (value) => {
          const result = value as ActionResult<Output>;
          return result.ok && fieldsOf ? fieldsOf(result.value) : {};
        },
      },
    );
  };
}

// F2, F5, F7: create, rename, update the value, archive and restore.
export const handleCreateBox = handle<z.infer<typeof createInput>, SavingsBoxV1>(
  SAVINGS_ROUTES.create,
  createInput,
  (session, input) =>
    createBoxFor(session, {
      name: input.name,
      initialValueCents: input.initialValue ? parseAmountInput(input.initialValue) : 0,
    }),
  (box) => ({ boxId: box.boxId }),
);
export const handleRenameBox = handle(SAVINGS_ROUTES.rename, renameInput, renameBoxFor);
export const handleUpdateBoxValue = handle(
  SAVINGS_ROUTES.updateValue,
  valueInput,
  (session, input: z.infer<typeof valueInput>) =>
    updateBoxValueFor(session, { boxId: input.boxId, valueCents: parseAmountInput(input.value) }),
);
export const handleArchiveBox = handle(SAVINGS_ROUTES.archive, boxTarget, archiveBoxFor);
export const handleRestoreBox = handle(SAVINGS_ROUTES.restore, boxTarget, restoreBoxFor);

// F3, F4: invest and redeem, with the key the form created when it opened (BR1.11).
function movementOf(input: z.infer<typeof movementInput>) {
  return {
    boxId: input.boxId,
    amountCents: parseAmountInput(input.amount),
    occurredOn: input.occurredOn,
    idempotencyKey: input.idempotencyKey,
  };
}
export const handleInvest = handle(SAVINGS_ROUTES.invest, movementInput, (session, input) =>
  investFor(session, movementOf(input)),
);
export const handleRedeem = handle(SAVINGS_ROUTES.redeem, movementInput, (session, input) =>
  redeemFor(session, movementOf(input)),
);

// F6: the history, a page at a time, and the deletion of a movement.
export const handleDeleteMovement = handle(
  SAVINGS_ROUTES.deleteMovement,
  movementTarget,
  deleteMovementFor,
);
export const handleLoadMovements = handle<z.infer<typeof movementsInput>, SavingsMovementPageV1>(
  SAVINGS_ROUTES.movements,
  movementsInput,
  loadBoxMovementsFor,
);
