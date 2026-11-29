// Composition of the U1 use cases for the screen areas (server only). Every call opens the
// person's transaction (path 1), builds the repositories and ports over that `tx` and runs the
// use case; events are delivered in the same transaction.
import { createAccountPort } from "@/account/application/account-port";
import { activatePerson, type ActivationIdentity } from "@/account/application/activate-person";
import type { CurrentPersonV1 } from "@/account/contracts/account-port.v1";
import { createUserProfileRepository } from "@/account/infrastructure/user-profile-repository";
import { createCategoriesPort } from "@/categories/application/categories-port";
import type { CategoryNameV1 } from "@/categories/contracts/categories-port.v1";
import { createCategoryRepository } from "@/categories/infrastructure/category-repository";
import { createLedgerPort } from "@/ledger/application/ledger-port";
import {
  recordTransaction,
  type RecordTransactionInput,
} from "@/ledger/application/record-transaction";
import type { TransactionViewV1 } from "@/ledger/contracts/ledger-port.v1";
import { MONTH_PAGE_SIZE } from "@/ledger/domain/transaction-rules";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import type { OrganizerSummaryV1 } from "@/organizers/contracts/organizers-port.v1";
import { createMembershipRepository } from "@/organizers/infrastructure/membership-repository";
import { createOrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { eventBus } from "@/platform/events/registry";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { monthOf } from "@/shared-kernel/month-ref";
import { notFound, ok } from "@/shared-kernel/result";
import { orderByUse } from "./quick-record-categories";

function servicesFor(tx: PersonTx, personId: string) {
  const profiles = createUserProfileRepository(tx);
  const organizers = createOrganizersPort({
    personId,
    organizers: createOrganizerRepository(tx),
    memberships: createMembershipRepository(tx),
  });
  const categories = createCategoriesPort({ organizers, categories: createCategoryRepository(tx) });
  const transactions = createTransactionRepository(tx);
  const ledger = createLedgerPort({ organizers, transactions });
  const account = createAccountPort({ personId, profiles });
  return { profiles, organizers, categories, transactions, ledger, account };
}

/** F2: first sign-in after the confirmation activates the person once (BR1.8, NFR9.3). */
export function activateSignedInPerson(identity: ActivationIdentity) {
  return withPersonTransaction(identity.personId, (tx) =>
    activatePerson(identity, {
      profiles: createUserProfileRepository(tx),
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
}

export interface TransactionPage {
  items: TransactionItem[];
  nextCursor: string | null;
}

async function toItems(
  services: ReturnType<typeof servicesFor>,
  organizerId: string,
  views: TransactionViewV1[],
): Promise<TransactionItem[]> {
  const ids = [...new Set(views.map((v) => v.categoryId))];
  const names = await services.categories.getCategoryNames(organizerId, ids);
  const byId = new Map((names.ok ? names.value : []).map((c) => [c.categoryId, c.name]));
  return views.map((v) => ({
    transactionId: v.transactionId,
    kind: v.kind,
    amountCents: v.amountCents,
    occurredOn: v.occurredOn,
    categoryName: byId.get(v.categoryId) ?? "",
  }));
}

export interface HomeData {
  person: CurrentPersonV1;
  organizer: OrganizerSummaryV1;
  month: string;
  /** Expense categories for the quick record, the most used first (BR4.7, BR7.1). */
  categories: CategoryNameV1[];
  page: TransactionPage;
}

/**
 * The home (T3/T5): last used organizer, its expense categories and the first page of the
 * current month in Brasília (F5). NOT_FOUND when the space is not ready yet (activation failed).
 * The categories are ordered by use after the reads, so a failing count changes only the order.
 */
export async function loadHome(
  personId: string,
  now: Date = new Date(),
  options: { correlationId?: string } = {},
): Promise<Result<HomeData>> {
  const home = await readHome(personId, now);
  if (!home.ok) return home;
  const categories = await orderByUse(
    {
      personId,
      organizerId: home.value.organizer.organizerId,
      kind: "expense",
      categories: home.value.categories,
    },
    { correlationId: options.correlationId },
  );
  return ok({ ...home.value, categories });
}

/** Everything the home reads in one transaction; the categories still in the default order. */
function readHome(personId: string, now: Date): Promise<Result<HomeData>> {
  return withPersonTransaction(personId, async (tx) => {
    const services = servicesFor(tx, personId);
    const person = await services.account.getCurrentPerson();
    if (!person.ok) return person;
    const lastUsed = await services.organizers.getLastUsedOrganizer();
    if (!lastUsed.ok) return lastUsed;
    const organizers = await services.organizers.listMyOrganizers();
    const organizer = organizers.ok
      ? organizers.value.find((o) => o.organizerId === lastUsed.value)
      : undefined;
    if (!organizer) return notFound();

    const month = monthOf(now);
    const [categories, list] = [
      await services.categories.orderForQuickRecord(organizer.organizerId, "expense", []),
      await services.ledger.listMonthTransactions(organizer.organizerId, month, {
        limit: MONTH_PAGE_SIZE,
      }),
    ];
    if (!categories.ok) return categories;
    if (!list.ok) return list;
    const items = await toItems(services, organizer.organizerId, list.value.items);
    return ok({
      person: person.value,
      organizer,
      month,
      categories: categories.value,
      page: { items, nextCursor: list.value.nextCursor },
    });
  });
}

/** Next 50 of the month list (BR4.8). */
export function loadMoreTransactions(
  personId: string,
  input: { organizerId: string; month: string; cursor: string },
): Promise<Result<TransactionPage>> {
  return withPersonTransaction(personId, async (tx) => {
    const services = servicesFor(tx, personId);
    const list = await services.ledger.listMonthTransactions(input.organizerId, input.month, {
      cursor: input.cursor,
      limit: MONTH_PAGE_SIZE,
    });
    if (!list.ok) return list;
    const items = await toItems(services, input.organizerId, list.value.items);
    return ok({ items, nextCursor: list.value.nextCursor });
  });
}

/** F4: records an expense by the minimal path and returns the row for the list. */
export function recordExpense(
  personId: string,
  input: RecordTransactionInput,
): Promise<Result<TransactionItem>> {
  return withPersonTransaction(personId, async (tx) => {
    const services = servicesFor(tx, personId);
    const recorded = await recordTransaction(input, {
      organizers: services.organizers,
      categories: services.categories,
      transactions: services.transactions,
    });
    if (!recorded.ok) return recorded;
    const [item] = await toItems(services, input.organizerId, [recorded.value]);
    return item ? ok(item) : notFound();
  });
}

/** Profile (T13): name and email of the person herself. */
export function loadProfile(personId: string): Promise<Result<CurrentPersonV1>> {
  return withPersonTransaction(personId, (tx) =>
    servicesFor(tx, personId).account.getCurrentPerson(),
  );
}
