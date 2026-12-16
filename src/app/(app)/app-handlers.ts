// RecordArea and TrackArea, server side: record an expense, load more of the month list and
// retry the activation. Input is validated with a schema at the boundary, before the domain
// (security-design §5). The Server Actions in actions.ts are thin wrappers over these handlers.
import { z } from "zod";
import type { RequestMeta } from "@/app/_server/request";
import { OWNERSHIP_KINDS } from "@/ledger/domain/ownership";
import {
  loadMoreTransactions,
  recordTransactionFor,
  type TransactionItem,
  type TransactionPage,
} from "@/app/_server/use-cases";
import { clearSessionCookies, type CookieJar } from "@/platform/auth/cookies";
import type { Identity } from "@/platform/auth/identity";
import { isSessionRevoked } from "@/platform/db/errors";
import { isSameOrigin } from "@/platform/http/origin";
import { observe, type ObserveOptions, UnexpectedError } from "@/platform/log/observe";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { APP_MESSAGES, recordMessage } from "./messages";

export type ActionFailureKind =
  | "validation"
  | "not_found"
  | "conflict"
  | "unauthenticated"
  | "forbidden"
  | "rate_limited"
  | "unexpected";

export type ActionResult<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      kind: ActionFailureKind;
      reason?: string;
      message: string;
      correlationId?: string;
    };

export interface AppDeps {
  meta: RequestMeta;
  identity: Identity | null;
  /** U7: the session cookies, cleared when the device session was revoked (BR21.22). */
  jar?: CookieJar;
}

/** U7 (BR21.22): the answer when the device session no longer exists; nothing was done. */
export const SESSION_ENDED = {
  ok: false,
  kind: "unauthenticated",
  reason: "session_revoked",
  message: APP_MESSAGES.sessionEnded,
} as const;

/** U7 (BR21.4, BR21.22): the accepted versions are not the current ones; nothing was done. */
export const ACCEPTANCE_PENDING = {
  ok: false,
  kind: "forbidden",
  reason: "acceptance_pending",
  message: APP_MESSAGES.acceptancePending,
} as const;

// U4 (F1): kind, date, description, "Repetir todo mês" and "Parcelar no cartão" are optional, so
// the minimal path of U1 sends the same four fields as before. Amounts are integer cents.
const recordInput = z.object({
  organizerId: z.uuid(),
  amountCents: z.number().int(),
  categoryId: z.uuid(),
  idempotencyKey: z.uuid(),
  kind: z.enum(["expense", "income"]).optional(),
  occurredOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  description: z.string().max(1_000).nullable().optional(),
  recurring: z.boolean().optional(),
  installments: z.object({ cardId: z.uuid(), count: z.number().int() }).nullable().optional(),
  // Intent 261206, U5 (F7, BR3.1): the card of a purchase without installments; never with
  // "Repetir todo mês" (the use case refuses it) and absent or null for "Sem cartão".
  cardId: z.uuid().nullable().optional(),
  // Intent 261206, U3 (BR1.1, ADR-014): sent only when it is not "Dividida", the default.
  ownership: z
    .object({ ownership: z.enum(OWNERSHIP_KINDS), ownerMembershipId: z.uuid().nullable() })
    .optional(),
  // Intent 261206, U7 (BR2.1, F4): "Pago com" one of her active benefits; absent or null is
  // "Conta ou cartão". The use case and the database check the rest (benefit.notUsable).
  paidWithBenefitId: z.uuid().nullable().optional(),
});

const loadMoreInput = z.object({
  organizerId: z.uuid(),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  cursor: z.string().min(1).max(500),
});

function outcomeOf<T>(result: ActionResult<T>): string {
  if (result.ok) return "ok";
  return result.kind === "unexpected" ? "unexpected" : result.kind.toUpperCase();
}

export function fromResult<T>(result: Result<T>): ActionResult<T> {
  if (result.ok) return { ok: true, value: result.value };
  const { code, reason } = result.error;
  const kind: ActionFailureKind =
    code === "NOT_FOUND"
      ? "not_found"
      : code === "CONFLICT"
        ? "conflict"
        : code === "FORBIDDEN"
          ? "forbidden"
          : "validation";
  return {
    ok: false,
    kind,
    reason,
    message: code === "NOT_FOUND" ? APP_MESSAGES.notFound : recordMessage(reason),
  };
}

/**
 * Common frame of every data-changing action: origin first (no effect when it fails),
 * then the identity, then the logged and measured work. U7: a revoked device session clears
 * the session cookies and answers SESSION_ENDED, logged with the outcome UNAUTHENTICATED.
 */
export async function guarded<T>(
  route: string,
  deps: AppDeps,
  work: (identity: Identity) => Promise<ActionResult<T>>,
  /** Intent 261206, U4 (NFR7.18): extra fields of the line, e.g. `created` from the value. */
  logFields?: Pick<ObserveOptions, "fields" | "fieldsOf">,
): Promise<ActionResult<T>> {
  if (!isSameOrigin(deps.meta.origin)) {
    return { ok: false, kind: "forbidden", message: APP_MESSAGES.forbidden };
  }
  const identity = deps.identity;
  if (!identity) return { ok: false, kind: "unauthenticated", message: APP_MESSAGES.signedOut };
  // U7 (BR21.4, BR21.22): without the acceptance of the current versions, nothing is written;
  // the screen keeps what was typed and shows the way to "Antes de começar".
  if (deps.meta.acceptancePending) return ACCEPTANCE_PENDING;
  const workUnlessRevoked = async (): Promise<ActionResult<T>> => {
    try {
      return await work(identity);
    } catch (error) {
      if (!isSessionRevoked(error)) throw error;
      return SESSION_ENDED;
    }
  };
  try {
    const result = await observe(
      route,
      deps.meta.correlationId,
      workUnlessRevoked,
      outcomeOf,
      logFields,
    );
    if (result === SESSION_ENDED && deps.jar) clearSessionCookies(deps.jar);
    return result;
  } catch (error) {
    const correlationId =
      error instanceof UnexpectedError ? error.correlationId : deps.meta.correlationId;
    return { ok: false, kind: "unexpected", message: APP_MESSAGES.unexpected, correlationId };
  }
}

/**
 * F4 of U1, F1 of U4: "Registrar", logged as transaction.record (NFR13.11). The same
 * idempotency key never creates a second transaction, series or purchase (BR14.7).
 */
export function handleRecordTransaction(
  raw: unknown,
  deps: AppDeps,
): Promise<ActionResult<TransactionItem>> {
  return guarded("transaction.record", deps, async (identity) => {
    const parsed = recordInput.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, kind: "validation", reason: "input", message: recordMessage("input") };
    }
    return fromResult(await recordTransactionFor(identity, parsed.data));
  });
}

/** F5: the next 50 of the month list. */
export function handleLoadMore(
  raw: unknown,
  deps: AppDeps,
): Promise<ActionResult<TransactionPage>> {
  return guarded("action:loadMoreTransactions", deps, async (identity) => {
    const parsed = loadMoreInput.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, kind: "validation", reason: "input", message: recordMessage("input") };
    }
    return fromResult(await loadMoreTransactions(identity, parsed.data));
  });
}

/** F2.5: "Tentar de novo" when the personal space could not be prepared. */
export function handleRetryActivation(
  deps: AppDeps,
): Promise<ActionResult<{ activated: boolean }>> {
  // U7 (BR21.3, BR21.25): the activation needs an acceptance, which only the confirmation or
  // "Antes de começar" gives. The retry activates nothing: the refresh that follows takes the
  // person, still without a profile, to "Antes de começar", whose "Continuar" activates her.
  return guarded("action:retryActivation", deps, async () => ({
    ok: true,
    value: { activated: false },
  }));
}
