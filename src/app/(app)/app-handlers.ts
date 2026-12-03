// RecordArea and TrackArea, server side: record an expense, load more of the month list and
// retry the activation. Input is validated with a schema at the boundary, before the domain
// (security-design §5). The Server Actions in actions.ts are thin wrappers over these handlers.
import { z } from "zod";
import type { RequestMeta } from "@/app/_server/request";
import {
  activateSignedInPerson,
  loadMoreTransactions,
  recordTransactionFor,
  type TransactionItem,
  type TransactionPage,
} from "@/app/_server/use-cases";
import type { Identity } from "@/platform/auth/identity";
import { isSameOrigin } from "@/platform/http/origin";
import { observe, UnexpectedError } from "@/platform/log/observe";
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
}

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
  // U6 (BR20.7): sent only when the person chose "Individual"; "Dividida" is the default.
  splitMode: z.enum(["split", "individual"]).optional(),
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
 * then the identity, then the logged and measured work.
 */
export async function guarded<T>(
  route: string,
  deps: AppDeps,
  work: (identity: Identity) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  if (!isSameOrigin(deps.meta.origin)) {
    return { ok: false, kind: "forbidden", message: APP_MESSAGES.forbidden };
  }
  const identity = deps.identity;
  if (!identity) return { ok: false, kind: "unauthenticated", message: APP_MESSAGES.signedOut };
  try {
    return await observe(route, deps.meta.correlationId, () => work(identity), outcomeOf);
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
    return fromResult(await recordTransactionFor(identity.personId, parsed.data));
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
    return fromResult(await loadMoreTransactions(identity.personId, parsed.data));
  });
}

/** F2.5: "Tentar de novo" when the personal space could not be prepared. */
export function handleRetryActivation(
  deps: AppDeps,
): Promise<ActionResult<{ activated: boolean }>> {
  return guarded("action:retryActivation", deps, async (identity) => {
    const result = await activateSignedInPerson(identity);
    return result.ok ? { ok: true, value: { activated: true } } : fromResult(result);
  });
}
