// Composition of the U1 use cases for the screen areas (server only). Every call opens the
// person's transaction (path 1), builds the repositories and ports over that `tx` and runs the
// use case; events are delivered in the same transaction. U4 adds the series, purchases and
// cards, and "garantir o mês" before the month list (BR14.8, F4). U5 adds the month chosen in
// the navigation and the BalanceCard of the home (F1, F3). U6 adds the split mark of each row.
// Intent 261206, U1: organizers hold only expenses (LedgerPortV2, BR4.1); the income categories
// and the pending-income band of the home are gone (the income lives in the profile).
import { createAccountPort } from "@/account/application/account-port";
import { activatePerson, type ActivationIdentity } from "@/account/application/activate-person";
import type { CurrentPersonV1 } from "@/account/contracts/account-port.v1";
import type { NewPolicyAcceptance } from "@/account/domain/policy-acceptance";
import { createBenefitsPort } from "@/benefits/application/benefits-port";
import type { BenefitsPortV1, BenefitV1 } from "@/benefits/contracts/benefits-port.v1";
import { createBenefitRepository } from "@/benefits/infrastructure/benefit-repository";
import { createCardsPort } from "@/cards/application/cards-port";
import type { CardV1 } from "@/cards/contracts/cards-port.v1";
import { createCardRepository } from "@/cards/infrastructure/card-repository";
import { createCardShareRepository } from "@/cards/infrastructure/card-share-repository";
import { createInvoiceRecordRepository } from "@/cards/infrastructure/invoice-record-repository";
import { createInvoiceRepository } from "@/cards/infrastructure/invoice-repository";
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
import type {
  ExpenseViewV2,
  LedgerPortV2,
  PaidWithBenefitV2,
} from "@/ledger/contracts/ledger-port.v2";
import { FORMER_MEMBER } from "@/ledger/domain/ownership";
import { MONTH_PAGE_SIZE } from "@/ledger/domain/transaction-rules";
import { createInstallmentPurchaseRepository } from "@/ledger/infrastructure/installment-purchase-repository";
import { createRecurringSeriesRepository } from "@/ledger/infrastructure/recurring-series-repository";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import { type MonthSummary, readMonthSummary } from "@/monthly-overview/application/month-overview";
import { futureLimit, resolveMonthUpTo } from "@/monthly-overview/domain/month-window";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import type { OrganizerSummaryV1 } from "@/organizers/contracts/organizers-port.v1";
import { createInvitationRepository } from "@/organizers/infrastructure/invitation-repository";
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
import type { RowOwnershipV1 } from "@/ui-kit/contracts/extension-points.v1";
import { orderByUse } from "./quick-record-categories";

export function servicesFor(tx: PersonTx, personId: string, correlationId?: string) {
  const profiles = createUserProfileRepository(tx);
  const organizers = createOrganizersPort({
    personId,
    organizers: createOrganizerRepository(tx),
    memberships: createMembershipRepository(tx),
    // Intent 261220 (FR5.3, FR6.1): the pending invitations of an organizer, for its members.
    invitations: createInvitationRepository(tx),
  });
  const categories = createCategoriesPort({ organizers, categories: createCategoryRepository(tx) });
  const transactions = createTransactionRepository(tx);
  const series = createRecurringSeriesRepository(tx);
  const purchases = createInstallmentPurchaseRepository(tx);
  // Intent 261206, U5 (contract 6): the cards are the Cards module's, through CardsPortV1.
  const cards = createCardsPort({
    personId,
    cards: createCardRepository(tx),
    shares: createCardShareRepository(tx),
    invoices: createInvoiceRepository(tx),
    records: createInvoiceRecordRepository(tx),
  });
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
  const account = createAccountPort({ personId, profiles });
  // Intent 261206, U7 (contract 9): the "Pago com" is checked against BenefitsPortV1.
  const benefits = createBenefitsPort({ repository: createBenefitRepository(tx) });
  const ledgerDeps: LedgerDeps = {
    organizers,
    categories,
    transactions,
    series,
    purchases,
    cards,
    benefits,
  };
  return {
    benefits,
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

/** One row of the month list as the screens show it (BR4.11); always an expense (BR4.1). */
export interface TransactionItem {
  transactionId: string;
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
  /**
   * Intent 261206, U3 (BR7.3, BR6.3): "de quem é", with the names and the viewer's membership the
   * marks need; null in Pessoal. Replaces the split mark of U6.
   */
  ownership?: RowOwnershipV1 | null;
  /**
   * Intent 261206, U7 (BR2.5): the "Pago com", already masked for the viewer: her benefit with its
   * kind, "other" for another member's, null (or absent) when not paid with a benefit.
   */
  paidWithBenefit?: PaidWithBenefitV2;
}

export interface TransactionPage {
  items: TransactionItem[];
  nextCursor: string | null;
}

/**
 * BR11.6: the labels of the authors and, since intent 261206 U3, of the named memberships, only
 * in a shared organizer and only of its own memberships, with the viewer's own membership.
 */
export async function authorsOf(
  services: Pick<Services, "organizers">,
  organizerId: string,
  views: ExpenseViewV2[],
): Promise<{ labels: Map<string, string>; viewerMembershipId: string } | null> {
  if (views.length === 0) return null;
  const membership = await services.organizers.requireActiveMembership(organizerId);
  if (!membership.ok || membership.value.organizerKind !== "shared") return null;
  const ids = new Set(views.map((v) => v.authorMembershipId));
  for (const v of views) if (v.ownership?.kind === "member") ids.add(v.ownership.ownerMembershipId);
  const labels = await services.organizers.getMembershipLabels(organizerId, [...ids]);
  return {
    labels: new Map((labels.ok ? labels.value : []).map((l) => [l.membershipId, l.label])),
    viewerMembershipId: membership.value.membershipId,
  };
}

/** Intent 261206, U3: the row's "de quem é" as the marks and the edit screen read it. */
export function rowOwnership(
  view: ExpenseViewV2,
  people: { labels: Map<string, string>; viewerMembershipId: string },
): RowOwnershipV1 | null {
  const o = view.ownership;
  if (!o) return null;
  const owner = o.kind === "member" ? o.ownerMembershipId : null;
  return {
    ownership: o.kind,
    authorMembershipId: view.authorMembershipId,
    ownerMembershipId: owner,
    confirmationStatus: o.kind === "member" ? o.confirmation : null,
    confirmationRevision: o.kind === "member" ? o.confirmationRevision : 0,
    ownerEnded: o.kind === "member" ? o.ownerEnded : false,
    authorName: people.labels.get(view.authorMembershipId) ?? FORMER_MEMBER,
    ownerName: owner ? (people.labels.get(owner) ?? FORMER_MEMBER) : null,
    viewerMembershipId: people.viewerMembershipId,
  };
}

export async function toItems(
  services: Pick<Services, "categories" | "organizers">,
  organizerId: string,
  views: ExpenseViewV2[],
): Promise<TransactionItem[]> {
  const ids = [...new Set(views.map((v) => v.categoryId))];
  const names = await services.categories.getCategoryNames(organizerId, ids);
  const byId = new Map((names.ok ? names.value : []).map((c) => [c.categoryId, c.name]));
  const people = await authorsOf(services, organizerId, views);
  return views.map((v) => ({
    transactionId: v.transactionId,
    amountCents: v.amountCents,
    occurredOn: v.occurredOn,
    categoryName: byId.get(v.categoryId) ?? "",
    ...(people ? { author: people.labels.get(v.authorMembershipId) ?? FORMER_MEMBER } : {}),
    description: v.description,
    recurring: v.recurring,
    installment: v.installment,
    ownership: people ? rowOwnership(v, people) : null,
    paidWithBenefit: v.paidWithBenefit ?? null,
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
  /**
   * U4: the cards for "Parcelar no cartão" (BR17.1). Intent 261206, U5 (R9, BR3.1): the cards the
   * person uses, her own and the shared ones, not archived, also for a purchase without
   * installments.
   */
  cards?: CardV1[];
  /** U5: the BalanceCard of the month, read in the same transaction (F1, BR19.1, NFR1.17). */
  balance?: MonthSummary;
  /** U5: the current month of São Paulo (BR19.6). */
  currentMonth?: string;
  /**
   * Intent 261209 (FR3.1): the last month the navigation of the Início reaches, the later of the
   * month after the current one and the last month with a transaction or an installment.
   */
  lastMonth?: string;
  /** Intent 261206, U3: who "De quem é" is said for, in a shared organizer (BR1.4). */
  people?: PeopleOfOrganizer | null;
  /** Intent 261206, U7 (F4): her active benefits, for "Pago com" in the quick record. */
  benefits?: BenefitV1[];
}

/**
 * Intent 261206, U7 (F4, BR2.1): her active benefits, for "Pago com". Like the cards, a read that
 * fails only hides the field: the record still works with "Conta ou cartão".
 */
export async function activeBenefitsOf(services: {
  benefits?: Pick<BenefitsPortV1, "listBenefits">;
}): Promise<BenefitV1[]> {
  if (!services.benefits) return [];
  const list = await services.benefits.listBenefits();
  return list.ok ? list.value.filter((benefit) => !benefit.archived) : [];
}

/** Intent 261206, U3 (BR1.4, BR1.6): the viewer's membership and the active members. */
export interface PeopleOfOrganizer {
  viewerMembershipId: string;
  activeMembers: { membershipId: string; name: string }[];
}

/** The people of a shared organizer for "De quem é"; null in Pessoal or for a non-member. */
export async function peopleOf(
  services: Pick<Services, "organizers">,
  organizerId: string,
): Promise<PeopleOfOrganizer | null> {
  const membership = await services.organizers.requireActiveMembership(organizerId);
  if (!membership.ok || membership.value.organizerKind !== "shared") return null;
  const members = await services.organizers.listActiveMembers(organizerId);
  if (!members.ok) return null;
  return {
    viewerMembershipId: membership.value.membershipId,
    activeMembers: members.value.map((m) => ({
      membershipId: m.membershipId,
      name: m.displayName,
    })),
  };
}

/**
 * The home (T3/T5): last used organizer, its expense categories and the first page of the
 * current month in Brasília (F5). NOT_FOUND when the space is not ready yet (activation failed).
 * The categories are ordered by use after the reads, so a failing count changes only the order.
 */
export async function loadHome(
  session: PersonSession,
  now: Date = new Date(),
  options: { correlationId?: string; month?: unknown } = {},
): Promise<Result<HomeData>> {
  const home = await readHome(session, now, options);
  if (!home.ok) return home;
  const organizerId = home.value.organizer.organizerId;
  const { personId, sessionId } = session;
  const categories = await orderByUse(
    { personId, sessionId, organizerId, kind: "expense", categories: home.value.categories },
    { correlationId: options.correlationId },
  );
  return ok({ ...home.value, categories });
}

/**
 * Intent 261209 (FR3.1, FR3.2, NFR3, NFR4): the month of the address of the Início and the
 * Resumo, checked on the server. One read, the existing `getTransactionMonthRange` of the organizer,
 * gives the limit (futureLimit); a month after it, or a malformed one, falls back to the current
 * month, so it never reaches `ensureMonth` and nothing is written for it.
 */
export async function forwardMonthOf(
  ledger: Pick<LedgerPortV2, "getTransactionMonthRange">,
  organizerId: string,
  requested: unknown,
  now: Date,
): Promise<Result<{ month: string; lastMonth: string }>> {
  const range = await ledger.getTransactionMonthRange([organizerId]);
  if (!range.ok) return range;
  const lastMonth = futureLimit(monthOf(now), range.value?.last ?? null);
  return ok({ month: resolveMonthUpTo(requested, now, lastMonth), lastMonth });
}

/** The ports the home reads (servicesFor in production, the in-memory doubles in unit tests). */
export type HomeServices = Pick<
  Services,
  "account" | "organizers" | "categories" | "ledger" | "cards"
> & { benefits?: Pick<BenefitsPortV1, "listBenefits"> };

/**
 * Everything the home reads in one transaction; the categories still in the default order. The
 * month is ensured before the list, so the occurrences of the series are in it (BR14.8, F4).
 * U5: the month may be one chosen in the navigation (BR19.6), and the BalanceCard's totals are
 * summed in the same transaction (F1, NFR1.17). Intent 261209 (FR3.1, FR3.2, FR3.4): the month of
 * the address may be a future one up to the limit (forwardMonthOf), resolved before
 * `ensureMonth`, which then writes the recurring bills of that month as it does for any month.
 */
export async function readHomeWith(
  services: HomeServices,
  now: Date,
  options: { month?: unknown } = {},
): Promise<Result<HomeData>> {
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
  const resolved = await forwardMonthOf(services.ledger, organizer.organizerId, options.month, now);
  if (!resolved.ok) return resolved;
  const { month, lastMonth } = resolved.value;
  const ensured = await services.ledger.ensureMonth(organizer.organizerId, month);
  if (!ensured.ok) return ensured;
  const [categories, list, cards, balance] = [
    await services.categories.orderForQuickRecord(organizer.organizerId, "expense", []),
    await services.ledger.listMonthExpenses(organizer.organizerId, month, {
      limit: MONTH_PAGE_SIZE,
    }),
    await services.cards.listMyCards(),
    await readMonthSummary({ ledger: services.ledger }, organizer.organizerId, month),
  ];
  if (!categories.ok) return categories;
  if (!list.ok) return list;
  const items = await toItems(services, organizer.organizerId, list.value.items);
  const people = await peopleOf(services, organizer.organizerId);
  const benefits = services.benefits ? { benefits: await activeBenefitsOf(services) } : {};
  return ok({
    people,
    ...benefits,
    person: person.value,
    organizer,
    month,
    currentMonth,
    lastMonth,
    ...(balance.ok ? { balance: balance.value } : {}),
    categories: categories.value,
    cards: cards.ok ? cards.value.filter((card) => !card.archived) : [],
    page: { items, nextCursor: list.value.nextCursor },
    organizers: organizers.ok ? organizers.value : [organizer],
  });
}

function readHome(
  session: PersonSession,
  now: Date,
  options: { correlationId?: string; month?: unknown },
): Promise<Result<HomeData>> {
  return withPersonTransaction(session, (tx) =>
    readHomeWith(servicesFor(tx, session.personId, options.correlationId), now, options),
  );
}

/** Next 50 of the month list (BR4.8). */
export function loadMoreTransactions(
  session: PersonSession,
  input: { organizerId: string; month: string; cursor: string },
): Promise<Result<TransactionPage>> {
  return withPersonTransaction(session, async (tx) => {
    const services = servicesFor(tx, session.personId);
    const list = await services.ledger.listMonthExpenses(input.organizerId, input.month, {
      cursor: input.cursor,
      limit: MONTH_PAGE_SIZE,
    });
    if (!list.ok) return list;
    const items = await toItems(services, input.organizerId, list.value.items);
    return ok({ items, nextCursor: list.value.nextCursor });
  });
}

/**
 * F4 of U1, F1 of U4: records an expense (never an income, BR4.1), a series or an installment purchase, in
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
