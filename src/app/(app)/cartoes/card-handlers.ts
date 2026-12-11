// The Cards screens, server side (intent 261206, U5: R10, R11, R12 and the invitations of
// Pendências; F1 to F6, F11, F12). Each action checks the origin and the session first (guarded,
// isSameOrigin), validates the input at the boundary, and is logged and measured with its Cards
// code, the card id and the fields of NFR7.23, never a value, a name or a person (NFR7.22). No
// action receives a person identifier, except the guest of an invitation (BR2.1). Amounts arrive
// as the text the person typed in reais and become integer cents by parseAmountInput.
import { z } from "zod";
import {
  answerCardInviteFor,
  archiveCardFor,
  cancelCardInviteFor,
  createCardFor,
  deleteInvoicePaymentFor,
  deleteInvoiceTransferFor,
  endCardShareFor,
  inviteToCardFor,
  loadEligibleGuestsFor,
  recordInvoicePaymentFor,
  recordInvoiceTransferFor,
  restoreCardFor,
  updateCardFor,
} from "@/app/_server/card-use-cases";
import type {
  CardV1,
  EligibleGuestV1,
  InvoiceRecordOutcomeV1,
} from "@/cards/contracts/cards-port.v1";
import type { Identity, PersonSession } from "@/platform/auth/identity";
import type { LogFields } from "@/platform/log/observe";
import { parseAmountInput } from "@/shared-kernel/amount-input";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { type ActionResult, type AppDeps, fromResult, guarded } from "../app-handlers";
import { cardMessage } from "../messages";

// Bounds what reaches the domain, which checks the 40 characters, the day, the amount and the
// date (BR1.1, BR5.1, BR6.3).
const name = z.string().max(1_000);
const closingDay = z.number().int();
const cardTarget = z.object({ cardId: z.uuid() });
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const amount = z.string().max(40);

const createInput = z.object({ name, closingDay });
const updateInput = cardTarget.extend({ name, closingDay });
const inviteInput = cardTarget.extend({ guestPersonId: z.uuid() });
const answerInput = cardTarget.extend({ answer: z.enum(["accept", "refuse"]) });
const paymentInput = cardTarget.extend({
  month,
  amount,
  paidOn: date,
  idempotencyKey: z.uuid(),
});
const paymentTarget = cardTarget.extend({ paymentId: z.uuid() });
const transferInput = cardTarget.extend({
  month,
  amount,
  transferredOn: date,
  idempotencyKey: z.uuid(),
});
const transferTarget = cardTarget.extend({ transferId: z.uuid() });

function invalidInput<T>(): ActionResult<T> {
  return { ok: false, kind: "validation", reason: "input", message: cardMessage("input") };
}

/**
 * The frame of every Cards action: the input parsed by `schema`, the card id and the extra
 * fields on the line (`fieldsOf` reads them from the input and the answer), and the reason of a
 * refusal turned into its pt-BR text.
 */
function handle<Input, Output>(
  route: string,
  schema: z.ZodType<Input>,
  run: (session: PersonSession, input: Input) => Promise<Result<Output>>,
  fieldsOf?: (input: Input, value: Output) => LogFields,
) {
  return (raw: unknown, deps: AppDeps): Promise<ActionResult<Output>> => {
    const parsed = schema.safeParse(raw);
    const input = parsed.success ? parsed.data : null;
    const fromInput: unknown = input === null ? undefined : (input as { cardId?: unknown }).cardId;
    const cardId = typeof fromInput === "string" ? fromInput : undefined;
    return guarded(
      route,
      deps,
      async (identity: Identity) => {
        if (input === null) return invalidInput<Output>();
        const answer = fromResult(await run(identity, input));
        return answer.ok || !answer.reason
          ? answer
          : { ...answer, message: cardMessage(answer.reason) };
      },
      {
        fields: cardId ? { cardId } : {},
        fieldsOf: (value) => {
          const result = value as ActionResult<Output>;
          return input !== null && result.ok && fieldsOf ? fieldsOf(input, result.value) : {};
        },
      },
    );
  };
}

// R10 (F1 to F3): create, change, archive and restore. "card.update" replaces the "card.rename"
// of the first delivery (NFR7.23).
export const handleCreateCard = handle<z.infer<typeof createInput>, CardV1>(
  "card.create",
  createInput,
  createCardFor,
  (_input, card) => ({ cardId: card.cardId }),
);
export const handleUpdateCard = handle("card.update", updateInput, updateCardFor);
export const handleArchiveCard = handle("card.archive", cardTarget, archiveCardFor);
export const handleRestoreCard = handle("card.restore", cardTarget, restoreCardFor);

// R11 (F4 to F6): who may be invited, the invitation, its answer, its cancellation and the end.
// A read, so it keeps the generic code of an action read (no Cards code in NFR7.23).
export const handleLoadEligibleGuests = handle<z.infer<typeof cardTarget>, EligibleGuestV1[]>(
  "action:loadEligibleGuests",
  cardTarget,
  loadEligibleGuestsFor,
);
export const handleInviteToCard = handle("card_share.invite", inviteInput, inviteToCardFor);
export const handleAnswerCardInvite = handle(
  "card_share.answer",
  answerInput,
  answerCardInviteFor,
  (input) => ({ accepted: input.answer === "accept" }),
);
export const handleCancelCardInvite = handle("card_share.cancel", cardTarget, cancelCardInviteFor);
export const handleEndCardShare = handle(
  "card_share.end",
  cardTarget,
  endCardShareFor,
  (_input, ended) => ({ endReason: ended.endReason }),
);

// R12 (F11, F12): the payment of the owner and the transfer of the owner or the guest. The
// amount typed in reais becomes integer cents here; the domain checks its range (BR5.1, BR6.3).
export const handleRecordInvoicePayment = handle<
  z.infer<typeof paymentInput>,
  InvoiceRecordOutcomeV1
>(
  "invoice_payment.record",
  paymentInput,
  (session, input) =>
    recordInvoicePaymentFor(session, {
      cardId: input.cardId,
      month: input.month,
      amountCents: parseAmountInput(input.amount),
      paidOn: input.paidOn,
      idempotencyKey: input.idempotencyKey,
    }),
  (input, outcome) => ({ month: input.month, replayed: outcome.replayed }),
);
export const handleDeleteInvoicePayment = handle(
  "invoice_payment.delete",
  paymentTarget,
  deleteInvoicePaymentFor,
);
export const handleRecordInvoiceTransfer = handle<
  z.infer<typeof transferInput>,
  InvoiceRecordOutcomeV1
>(
  "invoice_transfer.record",
  transferInput,
  (session, input) =>
    recordInvoiceTransferFor(session, {
      cardId: input.cardId,
      month: input.month,
      amountCents: parseAmountInput(input.amount),
      transferredOn: input.transferredOn,
      idempotencyKey: input.idempotencyKey,
    }),
  (input, outcome) => ({ month: input.month, replayed: outcome.replayed }),
);
export const handleDeleteInvoiceTransfer = handle(
  "invoice_transfer.delete",
  transferTarget,
  deleteInvoiceTransferFor,
);
