// Composition of the Savings use cases for the screens (server only), intent 261206 U6. Every call
// opens the person's transaction (path 1) and runs SavingsPortV1 over that `tx`, so each action
// writes everything or nothing; none takes a person (BR3.1) and none uses a service key. R13
// (/investimentos) and the "Investimentos" block of the panel read and write only through here.
import { computeMonthFor } from "@/app/_server/personal-balance-use-cases";
import {
  type PersonSession,
  type PersonTx,
  withPersonTransaction,
} from "@/platform/db/person-transaction";
import { isSessionRevoked } from "@/platform/db/errors";
import { correlationIdFrom, observe } from "@/platform/log/observe";
import { createSavingsPort } from "@/savings/application/savings-port";
import type {
  SavingsBoxV1,
  SavingsMovementInputV1,
  SavingsMovementPageV1,
  SavingsPortV1,
} from "@/savings/contracts/savings-port.v1";
import { createSavingsRepository } from "@/savings/infrastructure/savings-repository";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import {
  civilDateInSaoPaulo,
  type CivilDate,
  monthOf,
  type MonthRef,
} from "@/shared-kernel/month-ref";
import { ok } from "@/shared-kernel/result";
import { balanceDepsFor } from "./personal-balance-deps";
import { servicesFor } from "./use-cases";

/** NFR7.28: the codes of U6. */
export const SAVINGS_ROUTES = {
  list: "savings.list",
  movements: "savings.movements",
  create: "savings.create",
  rename: "savings.rename",
  updateValue: "savings.update_value",
  archive: "savings.archive",
  restore: "savings.restore",
  invest: "savings.invest",
  redeem: "savings.redeem",
  deleteMovement: "savings.delete_movement",
} as const;

function run<T>(session: PersonSession, work: (savings: SavingsPortV1) => Promise<T>): Promise<T> {
  return withPersonTransaction(session, (tx: PersonTx) =>
    work(createSavingsPort({ repository: createSavingsRepository(tx) })),
  );
}

/** The boxes and their total (F1, F8). */
export interface SavingsListData {
  boxes: SavingsBoxV1[];
  /** The total of the boxes, archived ones at zero (BR1.8). */
  totalCents: number;
}

/** The top of R13: the balance and the total wealth of the current month (BR2.3). */
export type SavingsTopData =
  /** No starting wealth: no balance, and no movement can be recorded yet (BR1.9, NFR3.49). */
  | { state: "no-wealth"; month: MonthRef }
  | {
      state: "balance";
      month: MonthRef;
      startMonth: MonthRef;
      balanceCents: number;
      totalWealthCents: number;
      /** BR1.5: the closing of each month from the start, for the notice of a negative month. */
      closings: Record<MonthRef, number>;
    };

/** A part of R13 that was read, or that could not be (F1.6: its own warning, the rest stays). */
export type Readable<T> = { ok: true; value: T } | { ok: false };

export interface SavingsScreenData {
  list: Readable<SavingsListData>;
  top: Readable<SavingsTopData>;
  today: CivilDate;
}

/**
 * A refusal or an unexpected failure of one part becomes "not read"; it was already logged with
 * its code by its own line. A revoked session goes up, so the page goes to "Sessão encerrada".
 */
async function readable<T>(work: Promise<Result<T>>): Promise<Readable<T>> {
  try {
    const result = await work;
    return result.ok ? result : { ok: false };
  } catch (error) {
    if (isSessionRevoked(error)) throw error;
    return { ok: false };
  }
}

/** F1, F8: the boxes and their total in one transaction, logged as savings.list (NFR7.28). */
export function loadSavingsListFor(
  session: PersonSession,
  options: { correlationId?: string } = {},
): Promise<Result<SavingsListData>> {
  return observe(
    SAVINGS_ROUTES.list,
    correlationIdFrom(options.correlationId),
    () =>
      run(session, async (savings) => {
        const boxes = await savings.listMyBoxes();
        if (!boxes.ok) return boxes;
        const total = await savings.getBoxesTotal();
        if (!total.ok) return total;
        return ok({ boxes: boxes.value, totalCents: total.value.totalCents });
      }),
    (result: Result<SavingsListData>) => (result.ok ? "ok" : result.error.code),
  );
}

/** BR2.3: the balance and the total wealth of the current month, with the closings (BR1.5). */
export async function loadSavingsTopFor(
  session: PersonSession,
  options: { correlationId?: string; now?: Date } = {},
): Promise<Result<SavingsTopData>> {
  const now = options.now ?? new Date();
  const month = monthOf(now);
  const computation = await computeMonthFor(session, month, {
    correlationId: options.correlationId,
    now: options.now,
  });
  if (!computation.ok) return computation;
  const { wealth, balance, closings } = computation.value;
  if (!wealth || !balance) return ok({ state: "no-wealth", month });
  const total = await withPersonTransaction(session, (tx) => {
    const balanceDeps = balanceDepsFor(tx, servicesFor(tx, session.personId), {
      now: options.now,
      correlationId: options.correlationId,
    });
    return balanceDeps.personalBalance.getTotalWealth(month);
  });
  if (!total.ok) return total;
  return ok({
    state: "balance",
    month,
    startMonth: wealth.startMonth,
    balanceCents: balance.closingCents,
    totalWealthCents: total.value.totalCents,
    closings: Object.fromEntries(closings.map((c) => [c.month, c.closingCents])),
  });
}

/** R13 (F1, NFR1.61): the list and the top read at the same time, each with its own failure. */
export async function loadSavingsScreenFor(
  session: PersonSession,
  options: { correlationId?: string; now?: Date } = {},
): Promise<SavingsScreenData> {
  const now = options.now ?? new Date();
  const [list, top] = await Promise.all([
    readable(loadSavingsListFor(session, options)),
    readable(loadSavingsTopFor(session, { ...options, now })),
  ]);
  return { list, top, today: civilDateInSaoPaulo(now) };
}

/** The current value of one of her boxes, for the texts that name it (BR1.6, BR1.10). */
export function loadBoxValueFor(
  session: PersonSession,
  input: { boxId: string },
): Promise<number | null> {
  return run(session, async (savings) => {
    const boxes = await savings.listMyBoxes();
    if (!boxes.ok) return null;
    return boxes.value.find((box) => box.boxId === input.boxId)?.currentValueCents ?? null;
  });
}

/** The start month of her balance, for "Use uma data entre <início> e hoje." (BR1.9). */
export async function loadStartMonthFor(session: PersonSession): Promise<MonthRef | null> {
  const wealth = await withPersonTransaction(session, (tx) =>
    balanceDepsFor(tx, servicesFor(tx, session.personId)).personalBalance.getStartingWealth(),
  );
  return wealth.ok && wealth.value ? wealth.value.startMonth : null;
}

export function createBoxFor(
  session: PersonSession,
  input: { name: string; initialValueCents: number },
): Promise<Result<SavingsBoxV1>> {
  return run(session, (savings) => savings.createBox(input.name, input.initialValueCents));
}

export function renameBoxFor(
  session: PersonSession,
  input: { boxId: string; name: string },
): Promise<Result<void>> {
  return run(session, (savings) => savings.renameBox(input.boxId, input.name));
}

export function updateBoxValueFor(
  session: PersonSession,
  input: { boxId: string; valueCents: number },
): Promise<Result<void>> {
  return run(session, (savings) => savings.updateValue(input.boxId, input.valueCents));
}

export function archiveBoxFor(
  session: PersonSession,
  input: { boxId: string },
): Promise<Result<void>> {
  return run(session, (savings) => savings.archiveBox(input.boxId));
}

export function restoreBoxFor(
  session: PersonSession,
  input: { boxId: string },
): Promise<Result<void>> {
  return run(session, (savings) => savings.restoreBox(input.boxId));
}

export function investFor(
  session: PersonSession,
  input: { boxId: string } & SavingsMovementInputV1,
): Promise<Result<void>> {
  return run(session, (savings) =>
    savings.invest(input.boxId, {
      amountCents: input.amountCents,
      occurredOn: input.occurredOn,
      idempotencyKey: input.idempotencyKey,
    }),
  );
}

export function redeemFor(
  session: PersonSession,
  input: { boxId: string } & SavingsMovementInputV1,
): Promise<Result<void>> {
  return run(session, (savings) =>
    savings.redeem(input.boxId, {
      amountCents: input.amountCents,
      occurredOn: input.occurredOn,
      idempotencyKey: input.idempotencyKey,
    }),
  );
}

export function deleteMovementFor(
  session: PersonSession,
  input: { movementId: string },
): Promise<Result<void>> {
  return run(session, (savings) => savings.deleteMovement(input.movementId));
}

/** F6 (NFR1.64): one page of the history of a box, 50 at a time. */
export function loadBoxMovementsFor(
  session: PersonSession,
  input: { boxId: string; cursor?: string | null },
): Promise<Result<SavingsMovementPageV1>> {
  return run(session, (savings) =>
    savings.listBoxMovements(input.boxId, input.cursor ?? undefined),
  );
}
