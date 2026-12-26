// RecordArea and the edit screen, server side (U4): undo, edit, delete, end a series and the
// categories of another organizer in the quick record. Each one checks the origin and the session
// first (the proxy already checks the origin, NFR14.5), validates the input with a schema at the
// boundary and is logged and measured with its own code, never with a description, an amount, a
// card's name or an identifier (NFR7.10, NFR13.11). Work 261209-usability-quick-wins (FR3): the
// organizers and cards the (+) of the panel needs to open the quick record.
import { z } from "zod";
import {
  answerConfirmationFor,
  changeOwnershipFor,
  decideRefusedFor,
  deleteTransactionFor,
  editPurchaseFor,
  editTransactionFor,
  endRecurringFor,
  loadPanelRecordFor,
  loadRecordOptionsFor,
  type PanelRecordContext,
  type RecordOptions,
  undoTransactionFor,
} from "@/app/_server/ledger-use-cases";
import type { TransactionItem } from "@/app/_server/use-cases";
import { REFUSED_DECISIONS } from "@/ledger/application/decide-refused";
import type { DeletedWhat } from "@/ledger/application/delete-transaction";
import type { PurchaseSummary } from "@/ledger/application/edit-transaction";
import { OWNERSHIP_KINDS } from "@/ledger/domain/ownership";
import type { Identity, PersonSession } from "@/platform/auth/identity";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { type ActionResult, type AppDeps, fromResult, guarded } from "./app-handlers";
import { EXPENSE_NOT_FOUND_MESSAGE, recordMessage } from "./messages";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const target = z.object({ organizerId: z.uuid(), transactionId: z.uuid() });
const scope = z.enum(["only", "forward"]);
// Intent 261206, U3 (ADR-014): "de quem é", from the one value domain; the named membership only
// with "member". The use case checks the rest of BR1.3 and the database the end (NFR7.14).
export const ownershipSchema = z.object({
  ownership: z.enum(OWNERSHIP_KINDS),
  ownerMembershipId: z.uuid().nullable(),
});
const editInput = target.extend({
  amountCents: z.number().int(),
  categoryId: z.uuid(),
  occurredOn: date,
  description: z.string().max(1_000).nullable(),
  scope: scope.optional(),
  ownership: ownershipSchema.optional(),
  // Intent 261206, U5 (F9): absent keeps the card, null takes it off.
  cardId: z.uuid().nullable().optional(),
  // Intent 261206, U7 (F5, BR2.4): absent keeps the "Pago com", null is "Conta ou cartão".
  paidWithBenefitId: z.uuid().nullable().optional(),
});
const purchaseInput = z.object({
  organizerId: z.uuid(),
  purchaseId: z.uuid(),
  totalAmountCents: z.number().int(),
  installmentCount: z.number().int(),
  purchasedOn: date,
  categoryId: z.uuid(),
  description: z.string().max(1_000).nullable(),
  cardId: z.uuid().nullable().optional(),
  ownership: ownershipSchema.optional(),
});
const ownershipInput = target.extend({ ownership: ownershipSchema, scope: scope.optional() });
// NFR3.16: the revision the screen read goes back with the answer.
const answerInput = target.extend({ revision: z.number().int().min(0) });
const decideInput = target.extend({ decision: z.enum(REFUSED_DECISIONS), scope: scope.optional() });
const deleteInput = target.extend({ scope: z.enum(["only", "forward"]).optional() });
const endInput = z.object({ organizerId: z.uuid(), seriesId: z.uuid(), fromMonth: month });
const optionsInput = z.object({ organizerId: z.uuid() });

const invalidInput = {
  ok: false,
  kind: "validation",
  reason: "input",
  message: recordMessage("input"),
} as const;

function withMessages<T>(result: Result<T>): ActionResult<T> {
  const answer = fromResult(result);
  return answer.ok || !answer.reason
    ? answer
    : { ...answer, message: recordMessage(answer.reason) };
}

function handle<Input, T>(
  route: string | ((input: Input) => string),
  schema: z.ZodType<Input>,
  run: (session: PersonSession, input: Input) => Promise<Result<T>>,
) {
  return (raw: unknown, deps: AppDeps): Promise<ActionResult<T>> => {
    const parsed = schema.safeParse(raw);
    const code =
      typeof route === "string" ? route : parsed.success ? route(parsed.data) : "transaction.edit";
    return guarded(code, deps, async (identity: Identity) => {
      if (!parsed.success) return invalidInput;
      return withMessages(await run(identity, parsed.data));
    });
  };
}

/** F2, BR14.4: "Desfazer". */
export const handleUndoTransaction = handle<z.infer<typeof target>, { undone: boolean }>(
  "transaction.undo",
  target,
  undoTransactionFor,
);

/** F3: "Salvar" of a single transaction or an occurrence; "este e os próximos" is series.edit. */
export const handleEditTransaction = handle<z.infer<typeof editInput>, TransactionItem>(
  (input) => (input.scope === "forward" ? "series.edit" : "transaction.edit"),
  editInput,
  editTransactionFor,
);

/** Intent 261206, U3: "De quem é" changed alone, logged as transaction.ownership (NFR7.13). */
export const handleChangeOwnership = handle<z.infer<typeof ownershipInput>, TransactionItem>(
  "transaction.ownership",
  ownershipInput,
  changeOwnershipFor,
);

/** NOT_FOUND of an answer says "Gasto não encontrado.", never whether the expense exists. */
function answering(
  route: string,
  answer: "confirmed" | "refused",
): (raw: unknown, deps: AppDeps) => Promise<ActionResult<TransactionItem>> {
  const run = handle<z.infer<typeof answerInput>, TransactionItem>(route, answerInput, (s, i) =>
    answerConfirmationFor(s, { ...i, answer }),
  );
  return async (raw, deps) => {
    const result = await run(raw, deps);
    return !result.ok && result.kind === "not_found"
      ? { ...result, message: EXPENSE_NOT_FOUND_MESSAGE }
      : result;
  };
}

/** Intent 261206, U3 (BR2.3, BR2.4): "Confirmar", logged as transaction.confirm. */
export const handleConfirmExpense = answering("transaction.confirm", "confirmed");

/** Intent 261206, U3 (BR2.3, BR2.4): "Recusar", logged as transaction.refuse. */
export const handleRefuseExpense = answering("transaction.refuse", "refused");

/** Intent 261206, U3 (BR4.1): "Fica só minha" or "Dividir", logged as transaction.ownership. */
export const handleDecideRefused = handle<z.infer<typeof decideInput>, TransactionItem>(
  "transaction.ownership",
  decideInput,
  decideRefusedFor,
);

/** F3, BR17.6: "Salvar" of a whole purchase. */
export const handleEditPurchase = handle<z.infer<typeof purchaseInput>, PurchaseSummary>(
  "installment.edit",
  purchaseInput,
  editPurchaseFor,
);

/** F3, BR14.6, BR15.7: "Excluir"; "este e os próximos" ends the series (series.end). */
export const handleDeleteTransaction = handle<
  z.infer<typeof deleteInput>,
  { deleted: DeletedWhat; count: number }
>(
  (input) => (input.scope === "forward" ? "series.end" : "transaction.delete"),
  deleteInput,
  deleteTransactionFor,
);

/** F3, BR17.7: "Excluir compra (N parcelas)". */
export const handleDeletePurchase = handle<
  z.infer<typeof target>,
  { deleted: DeletedWhat; count: number }
>("installment.delete", target, deleteTransactionFor);

/** F5.2, BR15.5: "Encerrar a partir de…". */
export const handleEndSeries = handle<
  z.infer<typeof endInput>,
  { seriesId: string; deleted: boolean }
>("series.end", endInput, endRecurringFor);

/** F1: the categories of the organizer chosen in "Hoje · Casa". */
export function handleRecordOptions(
  raw: unknown,
  deps: AppDeps,
): Promise<ActionResult<RecordOptions>> {
  return guarded("action:recordOptions", deps, async (identity) => {
    const parsed = optionsInput.safeParse(raw);
    if (!parsed.success) return invalidInput;
    return withMessages(
      await loadRecordOptionsFor(identity, parsed.data, {
        correlationId: deps.meta.correlationId,
      }),
    );
  });
}

/** Work 261209-usability-quick-wins (FR3.1, FR3.2): the context of the (+) of the panel. */
export function panelRecordContext(deps: AppDeps): Promise<ActionResult<PanelRecordContext>> {
  return guarded("action:panelRecordContext", deps, async (identity) =>
    withMessages(await loadPanelRecordFor(identity)),
  );
}
