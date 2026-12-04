// Composition of the U1 use cases for the screen areas (server only). Every call opens the
// person's transaction (path 1), builds the repositories and ports over that `tx` and runs the
// use case; events are delivered in the same transaction. U4 adds the series, purchases and
// cards, and "garantir o mês" before the month list (BR14.8, F4). U5 adds the month chosen in
// the navigation and the BalanceCard of the home (F1, F3). U6 adds the split mark of each row and
// the pending-income band of the home (BR20.7, BR20.10).
import { createAccountPort } from "@/account/application/account-port";
import { activatePerson, type ActivationIdentity } from "@/account/application/activate-person";
import type { CardV1, CurrentPersonV1 } from "@/account/contracts/account-port.v1";
import type { NewPolicyAcceptance } from "@/account/domain/policy-acceptance";
import { createCardRepository } from "@/account/infrastructure/card-repository";
import { createPolicyAcceptanceRepository } from "@/account/infrastructure/policy-acceptance-repository";
import { createUserProfileRepository } from "@/account/infrastructure/user-profile-repository";
import { createCategoriesPort } from "@/categories/application/categories-port";
import type { CategoryNameV1 } from "@/categories/contracts/categories-port.v1";
import { createCategoryRepository } from "@/categories/infrastructure/category-repository";
import { createLedgerPort, ENSURE_WARN_THRESHOLD } from "@/ledger/application/ledger-port";
import {
  type LedgerDeps,
  recordTransaction,
  type RecordTransactionInput,
} from "@/ledger/application/record-transaction";
import type { TransactionViewV1 } from "@/ledger/contracts/ledger-port.v1";
import { MONTH_PAGE_SIZE } from "@/ledger/domain/transaction-rules";
import { createInstallmentPurchaseRepository } from "@/ledger/infrastructure/installment-purchase-repository";
import { createRecurringSeriesRepository } from "@/ledger/infrastructure/recurring-series-repository";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import { type MonthSummary, readMonthSummary } from "@/monthly-overview/application/month-overview";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import type { OrganizerSummaryV1 } from "@/organizers/contracts/organizers-port.v1";
import { createMembershipRepository } from "@/organizers/infrastructure/membership-repository";
import { createOrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import {
  type PersonSession,
  type PersonTx,
  withPersonTransaction,
} from "@/platform/db/person-transaction";
import { eventBus } from "@/platform/events/registry";
import { correlationIdFrom, reportCount } from "@/platform/log/observe";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { monthOf } from "@/shared-kernel/month-ref";
import { notFound, ok } from "@/shared-kernel/result";
import { pendingIncomeOf } from "./income-split-deps";
import { orderByUse } from "./quick-record-categories";

export function servicesFor(tx: PersonTx, personId: string, correlationId?: string) {
  const profiles = createUserProfileRepository(tx);
  const organizers = createOrganizersPort({
    personId,
    organizers: createOrganizerRepository(tx),
    memberships: createMembershipRepository(tx),
  });
  const categories = createCategoriesPort({ organizers, categories: createCategoryRepository(tx) });
  const transactions = createTransactionRepository(tx);
  const series = createRecurringSeriesRepository(tx);
  const purchases = createInstallmentPurchaseRepository(tx);
  const cards = createCardRepository(tx);
  const ledger = createLedgerPort({
    organizers,
    transactions,
    series,
    // month.ensure: how many occurrences were written, only as a number (NFR13.11).
    onEnsured: (count, durationMs) =>
      reportCount({
        route: "month.ensure",
        correlationId: correlationIdFrom(correlationId),
        count,
        durationMs,
        warnAbove: ENSURE_WARN_THRESHOLD,
      }),
  });
  const account = createAccountPort({ personId, profiles, cards });
  const ledgerDeps: LedgerDeps = {
    organizers,
    categories,
    transactions,
    series,
    purchases,
    account,
  };
  return {
    profiles,
    organizers,
    categories,
    transactions,
    series,
    purchases,
    cards,
    ledger,
    account,
    ledgerDeps,
  };
}

export type Services = ReturnType<typeof servicesFor>;

/**
 * F2: the person is activated once (BR1.8, NFR9.3). U7 (BR21.3, BR21.25): only with the
 * acceptance of the current versions, written in the same transaction as the profile: the form's
 * SignupAcceptance from the confirmation of that sign-up, or the one of "Antes de começar".
 */
export function activateSignedInPerson(
  identity: ActivationIdentity & PersonSession,
  acceptance: NewPolicyAcceptance,
) {
  return withPersonTransaction(identity, (tx) =>
    activatePerson(identity, acceptance, {
      profiles: createUserProfileRepository(tx),
      acceptances: createPolicyAcceptanceRepository(tx),
      publish: (event) => eventBus.publish(tx, event),
    }),
  );
}

/** One row of the month list as the screens show it (BR4.11). */
export interface TransactionItem {
  transactionId: string;
  kind: "expense" | "income";
  amountCents: number;
  occurredOn: string;
  categoryName: string;
  /** U3, BR11.6: the author in shared organizers ("ex-membro" once she left); absent in Pessoal. */
  author?: string | null;
  /** U4 (BR14.3): the description, the row's main text when present. */
  description?: string | null;
  /** U4 (BR14.8): what the marks "recorrente" and "n/N" are made of. */
  recurring?: boolean;
  installment?: { number: number; count: number } | null;
  /** U6 (BR20.7): the mark "dividida" or "individual"; null on incomes and in Pessoal. */
  splitMode?: "split" | "individual" | null;
}

export interface TransactionPage {
  items: TransactionItem[];
  nextCursor: string | null;
}

/** BR11.6: the author labels, only in a shared organizer and only of its own memberships. */
export async function authorsOf(
  services: Services,
  organizerId: string,
  views: TransactionViewV1[],
): Promise<Map<string, string> | null> {
  if (views.length === 0) return null;
  const membership = await services.organizers.requireActiveMembership(organizerId);
  if (!membership.ok || membership.value.organizerKind !== "shared") return null;
  const labels = await services.organizers.getMembershipLabels(organizerId, [
    ...new Set(views.map((v) => v.authorMembershipId)),
  ]);
  return new Map((labels.ok ? labels.value : []).map((l) => [l.membershipId, l.label]));
}

export async function toItems(
  services: Services,
  organizerId: string,
  views: TransactionViewV1[],
): Promise<TransactionItem[]> {
  const ids = [...new Set(views.map((v) => v.categoryId))];
  const names = await services.categories.getCategoryNames(organizerId, ids);
  const byId = new Map((names.ok ? names.value : []).map((c) => [c.categoryId, c.name]));
  const authors = await authorsOf(services, organizerId, views);
  return views.map((v) => ({
    transactionId: v.transactionId,
    kind: v.kind,
    amountCents: v.amountCents,
    occurredOn: v.occurredOn,
    categoryName: byId.get(v.categoryId) ?? "",
    ...(authors ? { author: authors.get(v.authorMembershipId) ?? "ex-membro" } : {}),
    description: v.description,
    recurring: v.recurring,
    installment: v.installment,
    splitMode: v.splitMode,
  }));
}

export interface HomeData {
  person: CurrentPersonV1;
  organizer: OrganizerSummaryV1;
  month: string;
  /** Expense categories for the quick record, the most used first (BR4.7, BR7.1). */
  categories: CategoryNameV1[];
  page: TransactionPage;
  /** U3: the organizers of the switcher, Pessoal first (BR9.2), read with the page (NFR1.8). */
  organizers?: OrganizerSummaryV1[];
  /** U4: income categories for "Entrada", the most used first (BR14.1). */
  incomeCategories?: CategoryNameV1[];
  /** U4: the person's active cards, for "Parcelar no cartão" (BR17.1). */
  cards?: CardV1[];
  /** U5: the BalanceCard of the month, read in the same transaction (F1, BR19.1, NFR1.17). */
  balance?: MonthSummary;
  /** U5: the current month of São Paulo, where the month navigation stops (BR19.6). */
  currentMonth?: string;
  /** U6 (F4, BR20.10): "Ana ainda não informou a renda de dezembro", or null. */
  pendingIncome?: string | null;
}

/**
 * The home (T3/T5): last used organizer, its expense categories and the first page of the
 * current month in Brasília (F5). NOT_FOUND when the space is not ready yet (activation failed).
 * The categories are ordered by use after the reads, so a failing count changes only the order.
 */
export async function loadHome(
  session: PersonSession,
  now: Date = new Date(),
  options: { correlationId?: string; month?: string } = {},
): Promise<Result<HomeData>> {
  const home = await readHome(session, now, options);
  if (!home.ok) return home;
  const organizerId = home.value.organizer.organizerId;
  const { personId, sessionId } = session;
  const categories = await orderByUse(
    { personId, sessionId, organizerId, kind: "expense", categories: home.value.categories },
    { correlationId: options.correlationId },
  );
  const incomeCategories = await orderByUse(
    {
      personId,
      sessionId,
      organizerId,
      kind: "income",
      categories: home.value.incomeCategories ?? [],
    },
    { correlationId: options.correlationId },
  );
  return ok({ ...home.value, categories, incomeCategories });
}

/**
 * Everything the home reads in one transaction; the categories still in the default order. The
 * month is ensured before the list, so the occurrences of the series are in it (BR14.8, F4).
 * U5: the month may be one chosen in the navigation (BR19.6), and the BalanceCard's totals are
 * summed in the same transaction (F1, NFR1.17).
 */
function readHome(
  session: PersonSession,
  now: Date,
  options: { correlationId?: string; month?: string },
): Promise<Result<HomeData>> {
  return withPersonTransaction(session, async (tx) => {
    const services = servicesFor(tx, session.personId, options.correlationId);
    const person = await services.account.getCurrentPerson();
    if (!person.ok) return person;
    const lastUsed = await services.organizers.getLastUsedOrganizer();
    if (!lastUsed.ok) return lastUsed;
    const organizers = await services.organizers.listMyOrganizers();
    const organizer = organizers.ok
      ? organizers.value.find((o) => o.organizerId === lastUsed.value)
      : undefined;
    if (!organizer) return notFound();

    const currentMonth = monthOf(now);
    const month = options.month ?? currentMonth;
    const ensured = await services.ledger.ensureMonth(organizer.organizerId, month);
    if (!ensured.ok) return ensured;
    const [categories, incomeCategories, list, cards, balance] = [
      await services.categories.orderForQuickRecord(organizer.organizerId, "expense", []),
      await services.categories.orderForQuickRecord(organizer.organizerId, "income", []),
      await services.ledger.listMonthTransactions(organizer.organizerId, month, {
        limit: MONTH_PAGE_SIZE,
      }),
      await services.account.listMyCards(),
      await readMonthSummary({ ledger: services.ledger }, organizer.organizerId, month),
    ];
    if (!categories.ok) return categories;
    if (!list.ok) return list;
    const items = await toItems(services, organizer.organizerId, list.value.items);
    // U6 (F4): the band for the current month, only with 2 or more members of a shared organizer.
    const pendingIncome = await pendingIncomeOf(tx, services, organizer, now);
    return ok({
      person: person.value,
      organizer,
      month,
      currentMonth,
      pendingIncome,
      ...(balance.ok ? { balance: balance.value } : {}),
      categories: categories.value,
      incomeCategories: incomeCategories.ok ? incomeCategories.value : [],
      cards: cards.ok ? cards.value : [],
      page: { items, nextCursor: list.value.nextCursor },
      organizers: organizers.ok ? organizers.value : [organizer],
    });
  });
}

/** Next 50 of the month list (BR4.8). */
export function loadMoreTransactions(
  session: PersonSession,
  input: { organizerId: string; month: string; cursor: string },
): Promise<Result<TransactionPage>> {
  return withPersonTransaction(session, async (tx) => {
    const services = servicesFor(tx, session.personId);
    const list = await services.ledger.listMonthTransactions(input.organizerId, input.month, {
      cursor: input.cursor,
      limit: MONTH_PAGE_SIZE,
    });
    if (!list.ok) return list;
    const items = await toItems(services, input.organizerId, list.value.items);
    return ok({ items, nextCursor: list.value.nextCursor });
  });
}

/**
 * F4 of U1, F1 of U4: records an expense or an income, a series or an installment purchase, in
 * one transaction, and returns the row for the list (the transaction, the series' first
 * occurrence or the purchase's first installment).
 */
export function recordTransactionFor(
  session: PersonSession,
  input: RecordTransactionInput,
): Promise<Result<TransactionItem>> {
  return withPersonTransaction(session, async (tx) => {
    const services = servicesFor(tx, session.personId);
    const recorded = await recordTransaction(input, services.ledgerDeps);
    if (!recorded.ok) return recorded;
    const [item] = await toItems(services, input.organizerId, [recorded.value]);
    return item ? ok(item) : notFound();
  });
}

/** The minimal path of U1, kept under its name. */
export const recordExpense = recordTransactionFor;

/** Profile (T13): name and email of the person herself. */
export function loadProfile(session: PersonSession): Promise<Result<CurrentPersonV1>> {
  return withPersonTransaction(session, (tx) =>
    servicesFor(tx, session.personId).account.getCurrentPerson(),
  );
}
