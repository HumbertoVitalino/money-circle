// savings/contracts/savings-port.v1.ts — owner: Savings (contract 8, intent 261206, U6)
// The person's savings boxes ("caixinhas"), their investments and redemptions. Every operation
// runs bound to the caller's session: the person is always auth.uid(), never a parameter. Errors
// follow the Result of contract 7: NOT_FOUND for a box or movement that is not hers, and for an
// investment or redemption without a starting wealth (NFR3.49); CONFLICT for a name already used
// by a box not archived, an archived box, an archive with a value, the limit of 100 boxes and a
// deletion that would leave the box below zero; VALIDATION for an invalid field, a date out of
// range (`date.outOfRange`), a redemption above the value (`redeem.aboveValue`), a value above the
// ceiling and an idempotency key reused with other content (`idempotency.mismatch`).
// Changes decided by the U6 functional design ("Mudanças nos contratos", all additive):
// createBox takes an optional initial value (Q1); renameBox (Q6), restoreBox (Q5),
// listBoxMovements and deleteMovement (Q3); listMyBoxes also answers the archived boxes. U6 code
// generation pages listBoxMovements (NFR1.64): 50 per page, ordered by date and id, descending.
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";
import type { Result } from "@/shared-kernel/contracts/result.v1";

export type SavingsBoxId = string; // UUID
export type SavingsMovementId = string; // UUID

export interface SavingsBoxV1 {
  boxId: SavingsBoxId;
  name: string; // 1..40, trimmed
  currentValueCents: number; // integer cents, 0..9_999_999_999
  archived: boolean;
}

/** BR1.4, BR1.6: one investment or redemption of a box. */
export interface SavingsMovementV1 {
  movementId: SavingsMovementId;
  kind: "invest" | "redeem";
  amountCents: number; // integer cents, 1..9_999_999_999
  occurredOn: string; // "YYYY-MM-DD"
}

/** NFR1.64: the keyset of the next page of a box's history; opaque to the screens. */
export type SavingsMovementCursorV1 = string;

export interface SavingsMovementPageV1 {
  items: SavingsMovementV1[];
  /** Null on the last page. */
  nextCursor: SavingsMovementCursorV1 | null;
}

export interface SavingsMovementInputV1 {
  amountCents: number;
  occurredOn: string; // "YYYY-MM-DD", from the first day of the start month to today
  /** BR1.11: created when the dialog opens; a repeat answers the first result. */
  idempotencyKey: string;
}

export interface MonthlyMovementsV1 {
  month: MonthRef;
  investedCents: number;
  redeemedCents: number;
}

export interface SavingsPortV1 {
  /** The person's boxes, the archived ones with `archived: true` ("Arquivadas"). */
  listMyBoxes(): Promise<Result<SavingsBoxV1[]>>;
  /** BR1.1, BR1.2: the initial value is optional, zero when absent, and never moves the balance. */
  createBox(name: string, initialValueCents?: number): Promise<Result<SavingsBoxV1>>;
  /** BR1.1 (Q6). */
  renameBox(boxId: SavingsBoxId, name: string): Promise<Result<void>>;
  /** Allowed above the balance (FR7.4). */
  invest(boxId: SavingsBoxId, input: SavingsMovementInputV1): Promise<Result<void>>;
  /** VALIDATION above the box value (FR14.3, `redeem.aboveValue`). */
  redeem(boxId: SavingsBoxId, input: SavingsMovementInputV1): Promise<Result<void>>;
  /** Changes only the box (FR14.4, BR1.7). */
  updateValue(boxId: SavingsBoxId, valueCents: number): Promise<Result<void>>;
  /** CONFLICT unless the value is zero (FR14.6, BR1.8). */
  archiveBox(boxId: SavingsBoxId): Promise<Result<void>>;
  /** BR1.8 (Q5): CONFLICT when a box not archived already has the name. */
  restoreBox(boxId: SavingsBoxId): Promise<Result<void>>;
  /** Q3, NFR1.64: the history of a box, newest first, 50 per page. */
  listBoxMovements(
    boxId: SavingsBoxId,
    cursor?: SavingsMovementCursorV1,
  ): Promise<Result<SavingsMovementPageV1>>;
  /** BR1.10 (Q3): undoes the movement on the box and on the balance of its month. */
  deleteMovement(movementId: SavingsMovementId): Promise<Result<void>>;
  /** PersonalBalance. One entry per month in [from, to], zero for a month without movements. */
  getMonthlyMovements(from: MonthRef, to: MonthRef): Promise<Result<MonthlyMovementsV1[]>>;
  /** PersonalBalance: the current value of every box, archived ones included (they are zero). */
  getBoxesTotal(): Promise<Result<{ totalCents: number }>>;
}
