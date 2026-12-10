// Savings application: SavingsPortV1 (contract 8 of intent 261206, U6), bound to the caller
// (BR3.1): no operation takes a person, so the boxes and movements are always her own. The
// composition (src/app/_server/savings-use-cases.ts and personal-balance-deps.ts) builds it over
// the person's transaction; the unit tests build it over the in-memory doubles.
// - Every input is checked by the domain before the repository (BR1.1, BR1.2, BR1.4, BR1.6,
//   BR1.7, BR1.11); the database checks the same rules again, under the lock of the box, with the
//   start month of the balance (BR1.9) and the ceiling (NFR2.41).
// - Each action is one trip to the database (NFR1.59); only a refusal reads the box again, to
//   tell a box that is not hers (NOT_FOUND) from one archived (CONFLICT).
// - A refusal of the database comes back translated (savings-errors.ts); other errors go up.
import type {
  MonthlyMovementsV1,
  SavingsBoxV1,
  SavingsMovementPageV1,
  SavingsPortV1,
} from "@/savings/contracts/savings-port.v1";
import {
  decodeMovementCursor,
  encodeMovementCursor,
  isCalendarDate,
  MOVEMENT_PAGE_SIZE,
  MOVEMENT_REASONS,
  validateAmount,
  validateIdempotencyKey,
} from "@/savings/domain/movement";
import { BOX_REASONS, validateBoxName, validateBoxValue } from "@/savings/domain/savings-box";
import { SavingsRefusedError } from "@/savings/infrastructure/savings-errors";
import type {
  BoxState,
  MovementPosition,
  SavingsRepository,
} from "@/savings/infrastructure/savings-repository";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isMonthRef, monthDistance, monthRange } from "@/shared-kernel/month-ref";
import { fail, isUuid, notFound, ok, validation } from "@/shared-kernel/result";

export interface SavingsPortDeps {
  repository: SavingsRepository;
}

async function refusalsAsResult<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return ok(await work());
  } catch (error) {
    if (error instanceof SavingsRefusedError) return { ok: false, error: error.error };
    throw error;
  }
}

const boxNotFound = <T>(): Result<T> => notFound(BOX_REASONS.notFound);

export function createSavingsPort(deps: SavingsPortDeps): SavingsPortV1 {
  const { repository } = deps;

  /**
   * One UPDATE of a box in the state `when`. No row: NOT_FOUND when the box is not hers, CONFLICT
   * (box.archived) when it is archived and the change needs it active; restoring a box already
   * active, or archiving one already archived, changes nothing.
   */
  async function change(
    boxId: string,
    values: Parameters<SavingsRepository["update"]>[1],
    when: BoxState,
  ): Promise<Result<void>> {
    if (!isUuid(boxId)) return boxNotFound();
    const updated = await refusalsAsResult(() => repository.update(boxId, values, when));
    if (!updated.ok) return updated;
    if (updated.value) return ok(undefined);
    const box = await repository.find(boxId);
    if (!box) return boxNotFound();
    const wanted = values.archivedAt === undefined ? null : values.archivedAt !== null;
    if (wanted !== null && box.archived === wanted) return ok(undefined);
    return fail("CONFLICT", BOX_REASONS.archived);
  }

  function movement(
    kind: "invest" | "redeem",
    boxId: string,
    input: Parameters<SavingsPortV1["invest"]>[1],
  ): Promise<Result<void>> | Result<void> {
    if (!isUuid(boxId)) return boxNotFound();
    const amount = validateAmount(input.amountCents);
    if (!amount.ok) return amount;
    if (!isCalendarDate(input.occurredOn)) {
      return validation("date", MOVEMENT_REASONS.dateInvalid);
    }
    const key = validateIdempotencyKey(input.idempotencyKey);
    if (!key.ok) return key;
    const call = {
      amountCents: amount.value,
      occurredOn: input.occurredOn,
      idempotencyKey: key.value,
    };
    return refusalsAsResult(async () => {
      if (kind === "invest") await repository.invest(boxId, call);
      else await repository.redeem(boxId, call);
    });
  }

  return {
    async listMyBoxes() {
      return ok(await repository.listMine());
    },

    async createBox(name, initialValueCents = 0): Promise<Result<SavingsBoxV1>> {
      const checkedName = validateBoxName(name);
      if (!checkedName.ok) return checkedName;
      const value = validateBoxValue(initialValueCents);
      if (!value.ok) return value;
      return refusalsAsResult(() =>
        repository.insert({ name: checkedName.value, valueCents: value.value }),
      );
    },

    async renameBox(boxId, name) {
      const checkedName = validateBoxName(name);
      if (!checkedName.ok) return checkedName;
      return change(boxId, { name: checkedName.value }, "active");
    },

    async updateValue(boxId, valueCents) {
      const value = validateBoxValue(valueCents);
      if (!value.ok) return value;
      return change(boxId, { currentValueCents: value.value }, "active");
    },

    archiveBox: (boxId) => change(boxId, { archivedAt: new Date() }, "active"),
    restoreBox: (boxId) => change(boxId, { archivedAt: null }, "archived"),

    invest: async (boxId, input) => movement("invest", boxId, input),
    redeem: async (boxId, input) => movement("redeem", boxId, input),

    async deleteMovement(movementId) {
      if (!isUuid(movementId)) return notFound(MOVEMENT_REASONS.notFound);
      return refusalsAsResult(() => repository.deleteMovement(movementId));
    },

    async listBoxMovements(boxId, cursor): Promise<Result<SavingsMovementPageV1>> {
      if (!isUuid(boxId)) return boxNotFound();
      let after: MovementPosition | null = null;
      if (cursor !== undefined) {
        const decoded = decodeMovementCursor(cursor);
        if (!decoded.ok) return decoded;
        after = decoded.value;
      }
      const box = await repository.find(boxId);
      if (!box) return boxNotFound();
      // NFR1.64: one row more than the page says whether there is a next one.
      const rows = await repository.listMovements(boxId, after, MOVEMENT_PAGE_SIZE + 1);
      const items = rows.slice(0, MOVEMENT_PAGE_SIZE);
      const last = items.at(-1);
      return ok({
        items,
        nextCursor: rows.length > MOVEMENT_PAGE_SIZE && last ? encodeMovementCursor(last) : null,
      });
    },

    async getMonthlyMovements(from, to): Promise<Result<MonthlyMovementsV1[]>> {
      if (!isMonthRef(from) || !isMonthRef(to) || monthDistance(from, to) < 0) {
        return validation("month", "month.invalid");
      }
      const rows = await repository.monthlyMovements(from, to);
      const byMonth = new Map(rows.map((row) => [row.month, row]));
      // NFR1.58: a month without movements enters with zero.
      return ok(
        monthRange(from, to).map(
          (month) => byMonth.get(month) ?? { month, investedCents: 0, redeemedCents: 0 },
        ),
      );
    },

    async getBoxesTotal() {
      return ok({ totalCents: await repository.boxesTotal() });
    },
  };
}
