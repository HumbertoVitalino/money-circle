// Ledger application: the edit screen (T6, F3). Any active member opens, changes and saves a
// transaction (FR6.4): a single one (BR14.5), an occurrence "só este mês" or "este e os
// próximos" (BR15.3, BR15.4), or a whole installment purchase, whose installments are written
// again by the database with the purchase's author (BR17.6, BR15.9). Type and organizer never
// change. Each save runs in one person transaction (NFR9.18). Intent 261206 U3: "de quem é"
// changes with the save, for this transaction, the series from this month on, or the whole
// purchase (BR5.3); the database decides the confirmation again (BR3.1 to BR3.5) and its refusals
// come back as results (NFR7.14).
import type { ExpenseViewV2 } from "@/ledger/contracts/ledger-port.v2";
import {
  firstInstallmentMonth,
  installmentSchedule,
  validateInstallments,
} from "@/ledger/domain/installment-rules";
import { type OccurrenceScope, planForward } from "@/ledger/domain/recurring-rules";
import {
  normalizeDescription,
  PAID_WITH_NOT_USABLE,
  validateAmount,
  validateOccurredOn,
  validateOptionalCard,
  paidWithFits,
} from "@/ledger/domain/transaction-rules";
import type { InstallmentPurchaseRecord } from "@/ledger/infrastructure/installment-purchase-repository";
import type { TransactionRecord } from "@/ledger/infrastructure/transaction-repository";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { civilDateInSaoPaulo } from "@/shared-kernel/month-ref";
import { isUuid, notFound, ok, validation } from "@/shared-kernel/result";
import { askedOwnership, storedChoice } from "./change-ownership";
import { LedgerRefusedError, withRefusals } from "./ledger-refused";
import { checkedPaidWith, type LedgerDeps, required, toExpenseView } from "./record-transaction";

export interface PurchaseSummary {
  purchaseId: string;
  totalAmountCents: number;
  installmentCount: number;
  purchasedOn: string;
  categoryId: string;
  description: string | null;
  /** Opaque; the screen shows the card's name only to its owner (NFR3.18). */
  cardId: string | null;
  firstMonth: string;
  lastMonth: string;
  /** The amount of the first and of the last installment (BR17.4). */
  installmentCents: number;
  lastInstallmentCents: number;
}

export type EditableTransaction = {
  transaction: ExpenseViewV2;
  /** When it was written ("Registrado por Ana em 27/11"). */
  createdAt: string;
} & (
  | { type: "single" }
  | { type: "occurrence"; seriesId: string; occurrenceMonth: string; startMonth: string }
  | { type: "installment"; purchase: PurchaseSummary }
);

export type EditDeps = Pick<
  LedgerDeps,
  | "organizers"
  | "categories"
  | "transactions"
  | "series"
  | "purchases"
  | "cards"
  | "benefits"
  | "now"
>;

export const transactionNotFound = () => notFound<never>("transaction.not_found");

/** The transaction of the organizer, when the caller is an active member, with its kind. */
export async function findVisible(
  deps: Pick<EditDeps, "organizers" | "transactions">,
  organizerId: string,
  transactionId: string,
): Promise<Result<TransactionRecord & { organizerKind: "personal" | "shared" }>> {
  const membership = await deps.organizers.requireActiveMembership(organizerId);
  if (!membership.ok) return membership;
  const record = isUuid(transactionId) ? await deps.transactions.findById(transactionId) : null;
  return record && record.organizerId === organizerId
    ? ok({ ...record, organizerKind: membership.value.organizerKind })
    : transactionNotFound();
}

export function summarizePurchase(purchase: InstallmentPurchaseRecord): PurchaseSummary {
  const schedule = installmentSchedule({
    purchasedOn: purchase.purchasedOn,
    closingDay: purchase.closingDayUsed,
    totalAmountCents: purchase.totalAmountCents,
    installmentCount: purchase.installmentCount,
  });
  return {
    purchaseId: purchase.purchaseId,
    totalAmountCents: purchase.totalAmountCents,
    installmentCount: purchase.installmentCount,
    purchasedOn: purchase.purchasedOn,
    categoryId: purchase.categoryId,
    description: purchase.description,
    cardId: purchase.cardId,
    firstMonth: schedule[0]?.month ?? purchase.firstInstallmentMonth,
    lastMonth: schedule.at(-1)?.month ?? purchase.firstInstallmentMonth,
    installmentCents: schedule[0]?.amountCents ?? 0,
    lastInstallmentCents: schedule.at(-1)?.amountCents ?? 0,
  };
}

/** F3.1: opens a transaction for editing, with its series or its whole purchase. */
export async function loadForEdit(
  input: { organizerId: string; transactionId: string },
  deps: EditDeps,
): Promise<Result<EditableTransaction>> {
  const found = await findVisible(deps, input.organizerId, input.transactionId);
  if (!found.ok) return found;
  const record = found.value;
  const base = { transaction: toExpenseView(record), createdAt: record.createdAt };
  if (record.installmentPurchaseId) {
    const purchase = await required(deps.purchases, "the purchase repository").findById(
      record.installmentPurchaseId,
    );
    if (!purchase) return transactionNotFound();
    return ok({ ...base, type: "installment", purchase: summarizePurchase(purchase) });
  }
  if (record.recurringSeriesId && record.occurrenceMonth) {
    const series = await required(deps.series, "the series repository").findById(
      record.recurringSeriesId,
    );
    if (!series) return transactionNotFound();
    return ok({
      ...base,
      type: "occurrence",
      seriesId: series.seriesId,
      occurrenceMonth: record.occurrenceMonth,
      startMonth: series.startMonth,
    });
  }
  return ok({ ...base, type: "single" });
}

export interface EditTransactionInput {
  organizerId: string;
  transactionId: string;
  amountCents: number;
  categoryId: string;
  occurredOn: string;
  description: string | null;
  /** Only for an occurrence: "só este mês" (default) or "este e os próximos". */
  scope?: OccurrenceScope;
  /** U3: "de quem é", only for an expense of a shared organizer; the raw value is checked here. */
  ownership?: unknown;
  /**
   * Intent 261206, U5 (F9): the card of a single purchase; absent keeps it, null or "" takes it
   * out. Another card must be one the caller uses (CardsPortV1, and the database, NFR2.34).
   */
  cardId?: unknown;
  /**
   * Intent 261206, U7 (BR2.1, BR2.4, NFR3.54): the "Pago com"; absent keeps it, null takes the
   * benefit out ("Conta ou cartão"). Only the author changes it.
   */
  paidWithBenefitId?: unknown;
}

/** NFR3.54: "Troque o Pago com antes de mudar isso." */
export const PAID_WITH_CHANGE_FIRST = "paidWith.changeFirst";

/**
 * Intent 261206, U7 (BR2.1, BR2.4; NFR2.46, NFR3.54): the change of "Pago com" of an edit, given
 * the ownership and the card the row will have. Absent keeps the mark, and then a change of the
 * ownership or of the card that the mark does not allow asks to change the "Pago com" first. A
 * mark of another person ("other") is never changed here. The database checks it all again.
 */
export async function askedPaidWith(
  deps: Pick<LedgerDeps, "benefits">,
  record: Pick<TransactionRecord, "paidWithBenefit" | "installmentPurchaseId">,
  requested: unknown,
  next: { ownership: { ownership: string } | null; cardId: string | null },
): Promise<Result<{ paidWithBenefitId?: string | null }>> {
  const current = record.paidWithBenefit;
  const currentId = current && current !== "other" ? current.benefitId : null;
  if (requested === undefined || (currentId !== null && requested === currentId)) {
    if (current === null) return ok({});
    const fits = paidWithFits({
      ownership: next.ownership,
      cardId: next.cardId,
      installments: record.installmentPurchaseId !== null,
    });
    return fits ? ok({}) : validation("paidWith", PAID_WITH_CHANGE_FIRST);
  }
  if (current === "other") return validation("paidWith", PAID_WITH_NOT_USABLE);
  const paidWith = await checkedPaidWith(deps, {
    paidWithBenefitId: requested,
    ownership: next.ownership,
    cardId: next.cardId,
    installments: record.installmentPurchaseId !== null,
  });
  if (!paidWith.ok) return paidWith;
  return paidWith.value === currentId ? ok({}) : ok({ paidWithBenefitId: paidWith.value });
}

/** BR14.5, BR15.3, BR15.4: saves a single transaction or an occurrence. */
export function editTransaction(
  input: EditTransactionInput,
  deps: EditDeps,
): Promise<Result<ExpenseViewV2>> {
  return withRefusals(() => editChecked(input, deps));
}

async function editChecked(
  input: EditTransactionInput,
  deps: EditDeps,
): Promise<Result<ExpenseViewV2>> {
  const found = await findVisible(deps, input.organizerId, input.transactionId);
  if (!found.ok) return found;
  const record = found.value;
  if (record.installmentPurchaseId) return validation("transaction", "transaction.isInstallment");

  const amount = validateAmount(input.amountCents);
  if (!amount.ok) return amount;
  const category = await deps.categories.validateForTransaction(
    input.organizerId,
    input.categoryId,
    record.kind,
  );
  if (!category.ok) return category;
  const today = civilDateInSaoPaulo((deps.now ?? (() => new Date()))());
  // Editing the date of an existing occurrence only follows the 12 months ahead (NFR9 note).
  const date = validateOccurredOn(input.occurredOn, today);
  if (!date.ok) return date;
  const description = normalizeDescription(input.description);
  if (!description.ok) return description;
  const split = await askedOwnership(deps, {
    organizerId: input.organizerId,
    organizerKind: record.organizerKind,
    authorMembershipId: record.authorMembershipId,
    stored: storedChoice(record),
    requested: input.ownership,
  });
  if (!split.ok) return split;
  const card = await askedCard(deps, record, input.cardId);
  if (!card.ok) return card;
  // Intent 261206, U7: the "Pago com" with the ownership and the card the row will have.
  const paidWith = await askedPaidWith(deps, record, input.paidWithBenefitId, {
    ownership: split.value.ownership ?? storedChoice(record),
    cardId: card.value.cardId !== undefined ? card.value.cardId : record.cardId,
  });
  if (!paidWith.ok) return paidWith;
  const changes = {
    amountCents: amount.value.cents,
    categoryId: input.categoryId,
    occurredOn: date.value,
    description: description.value,
    ...split.value,
    ...card.value,
    ...paidWith.value,
  };

  let seriesWritten = false;
  if (input.scope === "forward" && record.recurringSeriesId && record.occurrenceMonth) {
    const series = required(deps.series, "the series repository");
    const current = await series.findById(record.recurringSeriesId);
    if (!current) return transactionNotFound();
    const plan = planForward(current, record.occurrenceMonth, changes);
    if (!plan.ok) return plan;
    const values = { ...plan.value.series, ...split.value, ...paidWith.value };
    if (!(await series.update(current.seriesId, values))) return transactionNotFound();
    seriesWritten = true;
    await afterSeries(() =>
      series.updateOccurrencesFrom(current.seriesId, plan.value.fromMonth, values),
    );
  }

  const updated = seriesWritten
    ? await afterSeries(() => deps.transactions.update(record.transactionId, changes))
    : await deps.transactions.update(record.transactionId, changes);
  if (updated) return ok(toExpenseView(updated));
  // NFR9.18: the series and its occurrences were already written in this transaction; an
  // expected-error result would commit them half done, so throw to roll the whole edit back.
  if (seriesWritten) throw new ForwardEditInterruptedError();
  return transactionNotFound();
}

/**
 * U5 (F9, BR3.1): the card change of a single purchase. Absent or the same card changes nothing;
 * null takes it out; another card must be one the caller uses. An occurrence never has a card.
 */
async function askedCard(
  deps: Pick<EditDeps, "cards">,
  record: TransactionRecord,
  requested: unknown,
): Promise<Result<{ cardId?: string | null }>> {
  if (requested === undefined) return ok({});
  const card = validateOptionalCard(requested);
  if (!card.ok) return card;
  if (card.value === record.cardId) return ok({});
  if (card.value === null) return ok({ cardId: null });
  if (record.recurringSeriesId) return validation("cardId", "card.notRecurring");
  const closing = await required(deps.cards, "the cards port").getClosingDay(card.value);
  if (!closing.ok) return validation("cardId", "card.unusable");
  return ok({ cardId: card.value });
}

/**
 * NFR9.18: once the series is written, a refusal of the database must not turn into a result,
 * which would commit the series alone; it rolls the whole edit back instead.
 */
async function afterSeries<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof LedgerRefusedError) throw new ForwardEditInterruptedError();
    throw error;
  }
}

/** Thrown when "este e os próximos" cannot finish after writing the series (NFR9.18). */
export class ForwardEditInterruptedError extends Error {
  override readonly name = "ForwardEditInterruptedError";
  constructor() {
    super("the forward edit could not update the occurrence after writing the series");
  }
}

export interface EditPurchaseInput {
  organizerId: string;
  purchaseId: string;
  totalAmountCents: number;
  installmentCount: number;
  purchasedOn: string;
  categoryId: string;
  description: string | null;
  /** A new card: one the caller uses, hers or shared with her (BR17.6; U5 NFR2.34). */
  cardId?: string | null;
  /** U3: copied to every installment by app.write_installments (BR5.1). */
  ownership?: unknown;
}

/** BR17.6: changes the whole purchase and writes all its installments again. */
export function editPurchase(
  input: EditPurchaseInput,
  deps: EditDeps,
): Promise<Result<PurchaseSummary>> {
  return withRefusals(() => editPurchaseChecked(input, deps));
}

async function editPurchaseChecked(
  input: EditPurchaseInput,
  deps: EditDeps,
): Promise<Result<PurchaseSummary>> {
  const membership = await deps.organizers.requireActiveMembership(input.organizerId);
  if (!membership.ok) return membership;
  const purchases = required(deps.purchases, "the purchase repository");
  const purchase = isUuid(input.purchaseId) ? await purchases.findById(input.purchaseId) : null;
  if (!purchase || purchase.organizerId !== input.organizerId) return transactionNotFound();

  const checked = validateInstallments({
    kind: "expense",
    totalAmountCents: input.totalAmountCents,
    installmentCount: input.installmentCount,
  });
  if (!checked.ok) return checked;
  const amount = validateAmount(input.totalAmountCents);
  if (!amount.ok) return amount;
  const category = await deps.categories.validateForTransaction(
    input.organizerId,
    input.categoryId,
    "expense",
  );
  if (!category.ok) return category;
  const today = civilDateInSaoPaulo((deps.now ?? (() => new Date()))());
  const date = validateOccurredOn(input.purchasedOn, today);
  if (!date.ok) return date;
  const description = normalizeDescription(input.description);
  if (!description.ok) return description;
  const split = await askedOwnership(deps, {
    organizerId: input.organizerId,
    organizerKind: membership.value.organizerKind,
    authorMembershipId: purchase.authorMembershipId,
    stored: storedChoice(purchase),
    requested: input.ownership,
  });
  if (!split.ok) return split;

  let card: { cardId: string; closingDayUsed: number } | undefined;
  if (input.cardId && input.cardId !== purchase.cardId) {
    const closing = isUuid(input.cardId)
      ? await required(deps.cards, "the cards port").getClosingDay(input.cardId)
      : null;
    if (!closing?.ok) return validation("cardId", "installments.card");
    card = { cardId: input.cardId, closingDayUsed: closing.value.closingDay };
  }
  const closingDay = card?.closingDayUsed ?? purchase.closingDayUsed;

  const changed = await purchases.update(purchase.purchaseId, {
    totalAmountCents: input.totalAmountCents,
    installmentCount: input.installmentCount,
    purchasedOn: date.value,
    firstInstallmentMonth: firstInstallmentMonth(date.value, closingDay),
    categoryId: input.categoryId,
    description: description.value,
    card,
    ...split.value,
  });
  if (!changed) return transactionNotFound();
  await purchases.writeInstallments(purchase.purchaseId);
  const saved = await purchases.findById(purchase.purchaseId);
  return saved ? ok(summarizePurchase(saved)) : transactionNotFound();
}
