// RecordArea composition of the quick record order (F6): the active categories come first, in
// the default order; the usage count then runs in its own transaction, with 1 s for the query
// and 1 s for the whole wait (connection included). On any failure the default order stays and
// the failure is logged without personal data (BR7.4, NFR9.8, NFR13.7). Intent 261220 (FR5.3,
// FR6.1): the organizers port also receives the invitation repository.
import { sql } from "drizzle-orm";
import type {
  CategoryNameV1,
  CategoryUsageV1,
  TransactionKind,
} from "@/categories/contracts/categories-port.v1";
import { mostUsedFirst } from "@/categories/domain/quick-record-order";
import { createLedgerPort } from "@/ledger/application/ledger-port";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import { createInvitationRepository } from "@/organizers/infrastructure/invitation-repository";
import { createMembershipRepository } from "@/organizers/infrastructure/membership-repository";
import { createOrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { errorTypeOf, writeLog } from "@/platform/log/logger";
import { correlationIdFrom, observe, type ObserveOptions } from "@/platform/log/observe";
import type { Result } from "@/shared-kernel/contracts/result.v1";

export const USAGE_TIMEOUT_MS = 1_000;

export interface UsageRequest {
  personId: string;
  /** U7 (NFR14.15): the device session, checked when the transaction opens. */
  sessionId: string;
  organizerId: string;
  kind: TransactionKind;
}

export type CountUsage = (request: UsageRequest) => Promise<Result<CategoryUsageV1[]>>;

/** LedgerPortV2.getCategoryUsage in a transaction of its own, with a statement timeout. */
const countUsage: CountUsage = ({ personId, sessionId, organizerId }) =>
  withPersonTransaction({ personId, sessionId }, async (tx) => {
    await tx.execute(
      sql`select set_config('statement_timeout', ${String(USAGE_TIMEOUT_MS)}, true)`,
    );
    const organizers = createOrganizersPort({
      personId,
      organizers: createOrganizerRepository(tx),
      memberships: createMembershipRepository(tx),
      invitations: createInvitationRepository(tx),
    });
    return createLedgerPort({
      organizers,
      transactions: createTransactionRepository(tx),
    }).getCategoryUsage(organizerId);
  });

class UsageTimeoutError extends Error {
  override readonly name = "UsageTimeoutError";
}

/** Gives up waiting after `ms`; the abandoned query is cut by its own statement timeout. */
function withDeadline<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new UsageTimeoutError()), ms);
  });
  return Promise.race([work, deadline]).finally(() => clearTimeout(timer));
}

export interface QuickRecordOrderOptions {
  correlationId?: string;
  /** Injected in tests. */
  count?: CountUsage;
  observe?: ObserveOptions;
}

/** The categories, already in the default order, with the most used of the person first. */
export function orderByUse(
  request: UsageRequest & { categories: CategoryNameV1[] },
  options: QuickRecordOrderOptions = {},
): Promise<CategoryNameV1[]> {
  const correlationId = correlationIdFrom(options.correlationId);
  const count = options.count ?? countUsage;

  const unavailable = (outcome: string, errorType?: string) =>
    writeLog(
      {
        ts: new Date().toISOString(),
        level: "warn",
        correlationId,
        route: "category.usage_unavailable",
        outcome,
        errorType,
        durationMs: 0,
      },
      options.observe?.sink,
    );

  return observe(
    "category.order",
    correlationId,
    async () => {
      try {
        const usage = await withDeadline(count(request), USAGE_TIMEOUT_MS);
        if (usage.ok) return mostUsedFirst(request.categories, usage.value);
        unavailable(usage.error.code);
      } catch (error) {
        unavailable("unexpected", errorTypeOf(error));
      }
      return request.categories;
    },
    () => "ok",
    options.observe,
  );
}
