// Savings infrastructure, intent 261206 U6: the person's boxes and movements over her transaction
// (path 1), so Row Level Security decides what she reads and changes (BR3.1, NFR2.39, NFR2.40).
// - The boxes are written by one INSERT or UPDATE with `returning`, limited to the columns the
//   person may write (NFR1.59, NFR2.39); the limit trigger and the checks decide the rest.
// - The movements are written and deleted only by app.savings_invest, app.savings_redeem and
//   app.delete_savings_movement, each in a savepoint, so a refusal leaves the transaction usable
//   (NFR2.41, NFR3.44); the refusals are translated by savings-errors.ts.
// - getMonthlyMovements is one grouped query by month (NFR1.58, index (person_id, month)); the
//   history is read by keyset, (occurred_on, id) descending, one row more than the page (NFR1.64).
// - Sums in bigint come back as text and are checked against the safe integer range (NFR3.24).
import { and, asc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { PersonTx } from "@/platform/db/person-transaction";
import { savingsBox } from "@/platform/db/schema";
import type {
  MonthlyMovementsV1,
  SavingsBoxV1,
  SavingsMovementInputV1,
  SavingsMovementV1,
} from "@/savings/contracts/savings-port.v1";
import { centsFromDb } from "@/shared-kernel/money";
import type { MonthRef } from "@/shared-kernel/month-ref";
import { savingsRefusalsTranslated } from "./savings-errors";

/** NFR3.24: a sum of Savings outside the safe integer range; a defect, never a rounded number. */
export class SavingsSumOverflowError extends Error {
  override readonly name = "SavingsSumOverflowError";
  constructor() {
    super("A Savings sum left the safe integer range");
  }
}

export type BoxState = "active" | "archived";

/** The position after the last movement of a page (NFR1.64). */
export interface MovementPosition {
  occurredOn: string;
  movementId: string;
}

export interface SavingsRepository {
  /** Her boxes, the archived ones too, by name. */
  listMine(): Promise<SavingsBoxV1[]>;
  /** One of her boxes, or null when it is not hers or does not exist. */
  find(boxId: string): Promise<SavingsBoxV1 | null>;
  insert(input: { name: string; valueCents: number }): Promise<SavingsBoxV1>;
  /**
   * One UPDATE with `returning`, only of a box in the state `when` (BR1.7, BR1.8). Null when no
   * box of hers is in that state: the caller tells a missing box from one in the other state.
   */
  update(
    boxId: string,
    values: { name?: string; currentValueCents?: number; archivedAt?: Date | null },
    when: BoxState,
  ): Promise<SavingsBoxV1 | null>;
  invest(boxId: string, input: SavingsMovementInputV1): Promise<string>;
  redeem(boxId: string, input: SavingsMovementInputV1): Promise<string>;
  deleteMovement(movementId: string): Promise<void>;
  /** Up to `limit` movements of the box after `after`, newest first. */
  listMovements(
    boxId: string,
    after: MovementPosition | null,
    limit: number,
  ): Promise<SavingsMovementV1[]>;
  /** Only the months with movements, in order (NFR1.58). */
  monthlyMovements(from: MonthRef, to: MonthRef): Promise<MonthlyMovementsV1[]>;
  boxesTotal(): Promise<number>;
  /** NFR2.42: only inside the account deletion (app.account_deleting). */
  onAccountDeleted(): Promise<void>;
  callerPersonId(): Promise<string | null>;
}

const columns = {
  boxId: savingsBox.id,
  name: savingsBox.name,
  currentValueCents: savingsBox.currentValueCents,
  archivedAt: savingsBox.archivedAt,
};

function toBox(row: {
  boxId: string;
  name: string;
  currentValueCents: number;
  archivedAt: Date | null;
}): SavingsBoxV1 {
  return {
    boxId: row.boxId,
    name: row.name,
    currentValueCents: row.currentValueCents,
    archived: row.archivedAt !== null,
  };
}

function cents(value: string | number | bigint | null): number {
  const parsed = centsFromDb(value ?? 0);
  if (!parsed.ok) throw new SavingsSumOverflowError();
  return parsed.cents;
}

function movementCall(
  tx: PersonTx,
  fn: "savings_invest" | "savings_redeem",
  boxId: string,
  input: SavingsMovementInputV1,
): Promise<string> {
  return savingsRefusalsTranslated(tx, async (sp) => {
    const call =
      fn === "savings_invest"
        ? sql`select app.savings_invest(${boxId}::uuid, ${input.amountCents}::bigint,
                                        ${input.occurredOn}::date, ${input.idempotencyKey}) as id`
        : sql`select app.savings_redeem(${boxId}::uuid, ${input.amountCents}::bigint,
                                        ${input.occurredOn}::date, ${input.idempotencyKey}) as id`;
    const rows = await sp.execute<{ id: string }>(call);
    const id = rows[0]?.id;
    if (!id) throw new Error(`app.${fn} answered no movement`);
    return id;
  });
}

export function createSavingsRepository(tx: PersonTx): SavingsRepository {
  return {
    async listMine() {
      const rows = await tx
        .select(columns)
        .from(savingsBox)
        .orderBy(asc(sql`lower(${savingsBox.name})`), asc(savingsBox.id));
      return rows.map(toBox);
    },

    async find(boxId) {
      const rows = await tx.select(columns).from(savingsBox).where(eq(savingsBox.id, boxId));
      const row = rows[0];
      return row ? toBox(row) : null;
    },

    async insert({ name, valueCents }) {
      // id and person_id are column defaults (gen_random_uuid(), auth.uid()): authenticated may
      // insert only the name and the value (NFR2.39).
      // A raw INSERT, because the query builder names every column, with DEFAULT for the absent.
      const rows = await savingsRefusalsTranslated(tx, (sp) =>
        sp.execute<{ id: string; name: string; current_value_cents: string }>(sql`
          insert into app.savings_box (name, current_value_cents)
          values (${name}, ${valueCents}::bigint)
          returning id, name, current_value_cents::text as current_value_cents`),
      );
      const row = rows[0];
      if (!row) throw new Error("savings box insert returned no row");
      return {
        boxId: row.id,
        name: row.name,
        currentValueCents: cents(row.current_value_cents),
        archived: false,
      };
    },

    async update(boxId, values, when) {
      const state =
        when === "active" ? isNull(savingsBox.archivedAt) : isNotNull(savingsBox.archivedAt);
      const rows = await savingsRefusalsTranslated(tx, (sp) =>
        sp
          .update(savingsBox)
          .set(values)
          .where(and(eq(savingsBox.id, boxId), state))
          .returning(columns),
      );
      const row = rows[0];
      return row ? toBox(row) : null;
    },

    invest: (boxId, input) => movementCall(tx, "savings_invest", boxId, input),
    redeem: (boxId, input) => movementCall(tx, "savings_redeem", boxId, input),

    async deleteMovement(movementId) {
      await savingsRefusalsTranslated(tx, (sp) =>
        sp.execute(sql`select app.delete_savings_movement(${movementId}::uuid)`),
      );
    },

    async listMovements(boxId, after, limit) {
      const rows = await tx.execute<{
        id: string;
        kind: "invest" | "redeem";
        amount_cents: string;
        occurred_on: string;
      }>(sql`
        select m.id, m.kind, m.amount_cents::text as amount_cents,
               to_char(m.occurred_on, 'YYYY-MM-DD') as occurred_on
        from app.savings_movement m
        where m.box_id = ${boxId}::uuid
          ${after ? sql`and (m.occurred_on, m.id) < (${after.occurredOn}::date, ${after.movementId}::uuid)` : sql``}
        order by m.occurred_on desc, m.id desc
        limit ${limit}`);
      return rows.map((row) => ({
        movementId: row.id,
        kind: row.kind,
        amountCents: cents(row.amount_cents),
        occurredOn: row.occurred_on,
      }));
    },

    async monthlyMovements(from, to) {
      const rows = await tx.execute<{
        month: string;
        invested_cents: string | null;
        redeemed_cents: string | null;
      }>(sql`
        select to_char(m.month, 'YYYY-MM') as month,
               (sum(m.amount_cents) filter (where m.kind = 'invest'))::text as invested_cents,
               (sum(m.amount_cents) filter (where m.kind = 'redeem'))::text as redeemed_cents
        from app.savings_movement m
        where m.person_id = (select auth.uid())
          and m.month between ${`${from}-01`}::date and ${`${to}-01`}::date
        group by m.month
        order by m.month`);
      return rows.map((row) => ({
        month: row.month,
        investedCents: cents(row.invested_cents),
        redeemedCents: cents(row.redeemed_cents),
      }));
    },

    async boxesTotal() {
      const rows = await tx.execute<{ total: string | null }>(
        sql`select sum(b.current_value_cents)::text as total from app.savings_box b`,
      );
      return cents(rows[0]?.total ?? null);
    },

    async onAccountDeleted() {
      await tx.execute(sql`select app.delete_my_savings_on_account_deletion()`);
    },

    async callerPersonId() {
      const rows = await tx.execute<{ caller: string | null }>(sql`select auth.uid() as caller`);
      return rows[0]?.caller ?? null;
    },
  };
}
