// Ledger application, intent 261206 U3: "Confirmar" and "Recusar" of the named person (BR2.3,
// BR2.4, BR5.2), logged as transaction.confirm and transaction.refuse. The answer goes through
// app.answer_expense_confirmation with the revision the screen read (NFR3.16): the function
// answers the row and its group that waits for the same membership. Its refusals come back as
// results: 42501 NOT_FOUND (never revealing the expense), 40001 and 40P01 CONFLICT (answered or
// changed since the screen opened), 22023 VALIDATION (NFR7.14).
import type { ExpenseViewV2 } from "@/ledger/contracts/ledger-port.v2";
import { CONFIRMATION_ANSWERS, type ConfirmationAnswer } from "@/ledger/domain/ownership";
import type { AnswerKind } from "@/ledger/infrastructure/transaction-repository";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isUuid, ok, validation } from "@/shared-kernel/result";
import { type EditDeps, findVisible, transactionNotFound } from "./edit-transaction";
import { withRefusals } from "./ledger-refused";
import { toExpenseView } from "./record-transaction";

export interface AnswerConfirmationInput {
  organizerId: string;
  transactionId: string;
  answer: unknown;
  /** The confirmationRevision the screen showed (NFR3.16). */
  revision: unknown;
}

export interface AnsweredExpense {
  expense: ExpenseViewV2;
  /** How many rows the answer changed: the expense and its group (BR5.2). */
  answered: number;
}

/**
 * The screen answers the row it shows, at that row's revision: the function reaches its series
 * or purchase and the group from it (contract 12, BR5.2).
 */
const ANSWERED_KIND: AnswerKind = "transaction";

export function answerConfirmation(
  input: AnswerConfirmationInput,
  deps: Pick<EditDeps, "organizers" | "transactions">,
): Promise<Result<AnsweredExpense>> {
  return withRefusals(async () => {
    if (!(CONFIRMATION_ANSWERS as readonly unknown[]).includes(input.answer)) {
      return validation("answer", "confirmation.answerInvalid");
    }
    if (!Number.isSafeInteger(input.revision) || (input.revision as number) < 0) {
      return validation("revision", "confirmation.revisionInvalid");
    }
    if (!isUuid(input.transactionId)) return transactionNotFound();
    const found = await findVisible(deps, input.organizerId, input.transactionId);
    if (!found.ok) return found;
    const answered = await deps.transactions.answer(
      ANSWERED_KIND,
      found.value.transactionId,
      input.answer as ConfirmationAnswer,
      input.revision as number,
    );
    const updated = await deps.transactions.findById(input.transactionId);
    return updated ? ok({ expense: toExpenseView(updated), answered }) : transactionNotFound();
  });
}
