// RecordArea and the edit screen, server side (U4): undo, edit, delete, end a series and the
// categories of another organizer in the quick record. Each one checks the origin and the session
// first (the proxy already checks the origin, NFR14.5), validates the input with a schema at the
// boundary and is logged and measured with its own code, never with a description, an amount, a
// card's name or an identifier (NFR7.10, NFR13.11).
import { z } from "zod";
import {
  changeSplitModeFor,
  deleteTransactionFor,
  editPurchaseFor,
  editTransactionFor,
  endRecurringFor,
  loadRecordOptionsFor,
  type RecordOptions,
  undoTransactionFor,
} from "@/app/_server/ledger-use-cases";
import type { TransactionItem } from "@/app/_server/use-cases";
import type { DeletedWhat } from "@/ledger/application/delete-transaction";
import type { PurchaseSummary } from "@/ledger/application/edit-transaction";
import type { Identity, PersonSession } from "@/platform/auth/identity";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { type ActionResult, type AppDeps, fromResult, guarded } from "./app-handlers";
import { recordMessage } from "./messages";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const target = z.object({ organizerId: z.uuid(), transactionId: z.uuid() });
// U6 (BR20.7): "Dividida" or "Individual".
const splitMode = z.enum(["split", "individual"]);
const editInput = target.extend({
  amountCents: z.number().int(),
  categoryId: z.uuid(),
  occurredOn: date,
  description: z.string().max(1_000).nullable(),
  scope: z.enum(["only", "forward"]).optional(),
  splitMode: splitMode.optional(),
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
  splitMode: splitMode.optional(),
});
const splitModeInput = target.extend({ splitMode });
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

/** U6 (F3, BR20.7): "Dividida / Individual" changed alone, logged as transaction.split_mode. */
export const handleChangeSplitMode = handle<z.infer<typeof splitModeInput>, TransactionItem>(
  "transaction.split_mode",
  splitModeInput,
  changeSplitModeFor,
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
