// Composition of the U4 ledger use cases for the screens (server only). Every call opens the
// person's transaction (path 1) and builds the repositories and ports over that `tx`
// (servicesFor), so each action writes everything or nothing (NFR9.18). Intent 261206, U5: the
// card use cases moved to card-use-cases.ts, over CardsPortV1. Work 261209-usability-quick-wins
// (FR3): what the (+) of the panel reads before it opens the quick record.
import type { BenefitV1 } from "@/benefits/contracts/benefits-port.v1";
import type { CardV1 } from "@/cards/contracts/cards-port.v1";
import type { CategoryNameV1 } from "@/categories/contracts/categories-port.v1";
import {
  type AnswerConfirmationInput,
  answerConfirmation,
} from "@/ledger/application/answer-confirmation";
import { changeOwnership, type ChangeOwnershipInput } from "@/ledger/application/change-ownership";
import { decideRefused, type DecideRefusedInput } from "@/ledger/application/decide-refused";
import {
  deleteTransaction,
  type DeleteTransactionInput,
  type DeletedWhat,
} from "@/ledger/application/delete-transaction";
import {
  type EditableTransaction,
  editPurchase,
  type EditPurchaseInput,
  editTransaction,
  type EditTransactionInput,
  loadForEdit,
  type PurchaseSummary,
} from "@/ledger/application/edit-transaction";
import {
  endRecurring,
  listRecurring,
  type RecurringItem,
} from "@/ledger/application/manage-recurring";
import { undoTransaction, type UndoInput } from "@/ledger/application/undo-transaction";
import type { OrganizerSummaryV1 } from "@/organizers/contracts/organizers-port.v1";
import {
  type PersonSession,
  type PersonTx,
  withPersonTransaction,
} from "@/platform/db/person-transaction";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isUuid, notFound, ok } from "@/shared-kernel/result";
import type { RowOwnershipV1 } from "@/ui-kit/contracts/extension-points.v1";
import { orderByUse } from "./quick-record-categories";
import {
  activeBenefitsOf,
  type PeopleOfOrganizer,
  peopleOf,
  servicesFor,
  type Services,
  type TransactionItem,
  toItems,
} from "./use-cases";

function run<T>(session: PersonSession, work: (services: Services) => Promise<T>): Promise<T> {
  return withPersonTransaction(session, (tx: PersonTx) => work(servicesFor(tx, session.personId)));
}

/** The organizer as the screens show it, when the person is an active member. */
async function organizerOf(
  services: Services,
  organizerId: string,
): Promise<OrganizerSummaryV1 | null> {
  const mine = await services.organizers.listMyOrganizers();
  return (mine.ok ? mine.value : []).find((o) => o.organizerId === organizerId) ?? null;
}

// --- Quick record -------------------------------------------------------------------------

/** Intent 261206, U1 (BR4.1): only expense categories; the quick record has no "Entrada". */
export interface RecordOptions {
  organizerId: string;
  expense: CategoryNameV1[];
  /** Intent 261206, U3: who "De quem é" is said for, in a shared organizer (BR1.4). */
  people: PeopleOfOrganizer | null;
}

/** F1: the categories of another organizer chosen in "Hoje · Casa", the most used first. */
export async function loadRecordOptionsFor(
  session: PersonSession,
  input: { organizerId: string },
  options: { correlationId?: string } = {},
): Promise<Result<RecordOptions>> {
  const read = await run(session, async (services) => {
    const categories = await services.categories.orderForQuickRecord(
      input.organizerId,
      "expense",
      [],
    );
    if (!categories.ok) return categories;
    return ok({
      categories: categories.value,
      people: await peopleOf(services, input.organizerId),
    });
  });
  if (!read.ok) return read;
  return ok({
    organizerId: input.organizerId,
    people: read.value.people,
    expense: await orderByUse(
      {
        ...session,
        organizerId: input.organizerId,
        kind: "expense",
        categories: read.value.categories,
      },
      { correlationId: options.correlationId },
    ),
  });
}

/**
 * Work 261209-usability-quick-wins (FR3.1, FR3.2): what the (+) of the panel needs before it opens
 * the quick record, read through the existing ports (no new query, NFR3): the person's organizers,
 * her Pessoal (where the form opens without a remembered organizer) and her active cards.
 */
export interface PanelRecordContext {
  organizers: OrganizerSummaryV1[];
  personalOrganizerId: string;
  cards: CardV1[];
  /** Intent 261206, U7 (F4): her active benefits, for "Pago com". */
  benefits?: BenefitV1[];
}

export async function panelRecordWith(services: {
  organizers: Pick<Services["organizers"], "listMyOrganizers">;
  cards: Pick<Services["cards"], "listMyCards">;
  benefits?: Pick<Services["benefits"], "listBenefits">;
}): Promise<Result<PanelRecordContext>> {
  const organizers = await services.organizers.listMyOrganizers();
  if (!organizers.ok) return organizers;
  const personal = organizers.value.find((o) => o.kind === "personal");
  if (!personal) return notFound("organizer.not_found");
  const cards = await services.cards.listMyCards();
  if (!cards.ok) return cards;
  return ok({
    organizers: organizers.value,
    personalOrganizerId: personal.organizerId,
    cards: cards.value.filter((card) => !card.archived),
    ...(services.benefits ? { benefits: await activeBenefitsOf(services) } : {}),
  });
}

export function loadPanelRecordFor(session: PersonSession): Promise<Result<PanelRecordContext>> {
  return run(session, (services) => panelRecordWith(services));
}

/** F2, BR14.4: "Desfazer" in the toast. */
export function undoTransactionFor(
  session: PersonSession,
  input: UndoInput,
): Promise<Result<{ undone: boolean }>> {
  return run(session, (services) => undoTransaction(input, services.ledgerDeps));
}

// --- Edit screen (T6) ---------------------------------------------------------------------

export interface EditScreenData {
  organizer: OrganizerSummaryV1;
  editable: EditableTransaction;
  categoryName: string;
  /** Every category of the transaction's kind, archived ones included only when in use. */
  categories: CategoryNameV1[];
  /** "Registrado por Ana" in shared organizers; null in Pessoal. */
  author: string | null;
  /** The card's name, only when the caller reads the card (U5: owner or active guest, NFR2.30). */
  cardName: string | null;
  /** The cards the caller uses, not archived, to swap the card of a purchase (BR17.6; U5 F9). */
  cards: CardV1[];
  /** Intent 261206, U3: "de quem é" with names and the viewer; null in Pessoal. */
  ownership: RowOwnershipV1 | null;
  /** Intent 261206, U3: who "De quem é" is said for (BR1.4); null in Pessoal. */
  people: PeopleOfOrganizer | null;
  /** Intent 261206, U7 (F5): her active benefits, for "Pago com". */
  benefits?: BenefitV1[];
}

/** F3.1: the transaction of the address, in whichever organizer of the person it is. */
export function loadEditFor(
  session: PersonSession,
  input: { transactionId: string },
): Promise<Result<EditScreenData>> {
  return run(session, async (services) => {
    const found = isUuid(input.transactionId)
      ? await services.transactions.findById(input.transactionId)
      : null;
    if (!found) return notFound("transaction.not_found");
    const organizer = await organizerOf(services, found.organizerId);
    if (!organizer) return notFound("transaction.not_found");
    const editable = await loadForEdit(
      { organizerId: organizer.organizerId, transactionId: found.transactionId },
      services.ledgerDeps,
    );
    if (!editable.ok) return editable;

    const active = await services.categories.orderForQuickRecord(
      organizer.organizerId,
      "expense",
      [],
    );
    const names = await services.categories.getCategoryNames(organizer.organizerId, [
      editable.value.transaction.categoryId,
    ]);
    const current = names.ok ? names.value[0] : undefined;
    const categories = active.ok ? active.value : [];
    if (current && !categories.some((c) => c.categoryId === current.categoryId)) {
      categories.push(current);
    }
    const [item] = await toItems(services, organizer.organizerId, [editable.value.transaction]);
    // Intent 261206, U5: the cards the person uses (her own and the shared ones); the name of the
    // purchase's card only when she reads it (NFR2.30).
    const cards = await services.cards.listMyCards();
    const mine = cards.ok ? cards.value : [];
    const cardId =
      editable.value.type === "installment"
        ? editable.value.purchase.cardId
        : (editable.value.transaction.card?.cardId ?? null);
    const purchaseCard = cardId ? mine.find((card) => card.cardId === cardId) : undefined;
    return ok({
      organizer,
      editable: editable.value,
      categoryName: current?.name ?? "",
      categories,
      author: item?.author ?? null,
      cardName: purchaseCard?.name ?? null,
      cards: mine.filter((card) => !card.archived),
      ownership: item?.ownership ?? null,
      people: await peopleOf(services, organizer.organizerId),
      // Only for a single expense or an occurrence: a purchase never takes a benefit (BR2.4).
      benefits: editable.value.type === "installment" ? [] : await activeBenefitsOf(services),
    });
  });
}

/** F3, BR14.5, BR15.3, BR15.4: saves a single transaction or an occurrence. */
export function editTransactionFor(
  session: PersonSession,
  input: EditTransactionInput,
): Promise<Result<TransactionItem>> {
  return run(session, async (services) => {
    const saved = await editTransaction(input, services.ledgerDeps);
    if (!saved.ok) return saved;
    const [item] = await toItems(services, input.organizerId, [saved.value]);
    return item ? ok(item) : notFound("transaction.not_found");
  });
}

/** Intent 261206, U3: "De quem é" changed alone, logged as transaction.ownership. */
export function changeOwnershipFor(
  session: PersonSession,
  input: ChangeOwnershipInput,
): Promise<Result<TransactionItem>> {
  return run(session, async (services) => {
    const saved = await changeOwnership(input, services.ledgerDeps);
    if (!saved.ok) return saved;
    const [item] = await toItems(services, input.organizerId, [saved.value]);
    return item ? ok(item) : notFound("transaction.not_found");
  });
}

/** Intent 261206, U3: "Confirmar" or "Recusar" (transaction.confirm, transaction.refuse). */
export function answerConfirmationFor(
  session: PersonSession,
  input: AnswerConfirmationInput,
): Promise<Result<TransactionItem>> {
  return run(session, async (services) => {
    const answered = await answerConfirmation(input, services.ledgerDeps);
    if (!answered.ok) return answered;
    const [item] = await toItems(services, input.organizerId, [answered.value.expense]);
    return item ? ok(item) : notFound("transaction.not_found");
  });
}

/** Intent 261206, U3: "Fica só minha" or "Dividir" of a refused expense (transaction.ownership). */
export function decideRefusedFor(
  session: PersonSession,
  input: DecideRefusedInput,
): Promise<Result<TransactionItem>> {
  return run(session, async (services) => {
    const decided = await decideRefused(input, services.ledgerDeps);
    if (!decided.ok) return decided;
    const [item] = await toItems(services, input.organizerId, [decided.value]);
    return item ? ok(item) : notFound("transaction.not_found");
  });
}

/** F3, BR17.6: saves the whole purchase. */
export function editPurchaseFor(
  session: PersonSession,
  input: EditPurchaseInput,
): Promise<Result<PurchaseSummary>> {
  return run(session, (services) => editPurchase(input, services.ledgerDeps));
}

/** F3, BR14.6, BR15.7, BR17.7: deletes after the confirmation. */
export function deleteTransactionFor(
  session: PersonSession,
  input: DeleteTransactionInput,
): Promise<Result<{ deleted: DeletedWhat; count: number }>> {
  return run(session, (services) => deleteTransaction(input, services.ledgerDeps));
}

// --- Recurring (T11) ----------------------------------------------------------------------

export interface RecurringData {
  organizerId: string;
  organizerName: string;
  items: RecurringItem[];
}

/** F5: the active series of the current organizer (BR2.4). */
export function loadRecurringFor(session: PersonSession): Promise<Result<RecurringData>> {
  return run(session, async (services) => {
    const current = await services.organizers.getLastUsedOrganizer();
    if (!current.ok) return current;
    const organizer = await organizerOf(services, current.value);
    if (!organizer) return notFound();
    const items = await listRecurring(
      { organizerId: organizer.organizerId },
      { organizers: services.organizers, categories: services.categories, series: services.series },
    );
    if (!items.ok) return items;
    return ok({
      organizerId: organizer.organizerId,
      organizerName: organizer.name,
      items: items.value,
    });
  });
}

/** F5.2, BR15.5: "Encerrar a partir de…". */
export function endRecurringFor(
  session: PersonSession,
  input: { organizerId: string; seriesId: string; fromMonth: string },
): Promise<Result<{ seriesId: string; deleted: boolean }>> {
  return run(session, (services) =>
    endRecurring(input, {
      organizers: services.organizers,
      categories: services.categories,
      series: services.series,
    }),
  );
}
