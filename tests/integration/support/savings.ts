import { randomUUID } from "node:crypto";
import { asPerson, type Sql } from "./db";

// Intent 261206, U6 arrangements against the local Supabase: boxes written by the person under
// Row Level Security (the INSERT and UPDATE of the column privileges), movements through the
// restricted functions, and the rows only the database writes (the movements, the marks of
// app.balance_dirty_log) read by the migration owner (`admin`).

/** A box of `personId`, inserted with her identity; answers its id. */
export function createBoxAs(
  appServer: Sql,
  personId: string,
  name: string,
  valueCents = 0,
): Promise<string> {
  return asPerson(appServer, personId, async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into app.savings_box (name, current_value_cents)
      values (${name}, ${valueCents}) returning id`;
    return row!.id;
  });
}

export interface MovementCall {
  amountCents: number;
  occurredOn: string;
  key?: string;
}

/** app.savings_invest or app.savings_redeem as `personId`; answers the movement id. */
export function moveAs(
  appServer: Sql,
  personId: string,
  kind: "invest" | "redeem",
  boxId: string,
  call: MovementCall,
): Promise<string> {
  const key = call.key ?? randomUUID();
  return asPerson(appServer, personId, async (tx) => {
    const [row] =
      kind === "invest"
        ? await tx<{ id: string }[]>`
            select app.savings_invest(${boxId}::uuid, ${call.amountCents}::bigint,
                                      ${call.occurredOn}::date, ${key}) as id`
        : await tx<{ id: string }[]>`
            select app.savings_redeem(${boxId}::uuid, ${call.amountCents}::bigint,
                                      ${call.occurredOn}::date, ${key}) as id`;
    return row!.id;
  });
}

/** app.delete_savings_movement as `personId`. */
export function deleteMovementAs(
  appServer: Sql,
  personId: string,
  movementId: string,
): Promise<unknown> {
  return asPerson(
    appServer,
    personId,
    (tx) => tx`select app.delete_savings_movement(${movementId}::uuid)`,
  );
}

/** The value of a box, read by the migration owner. */
export async function boxValueOf(admin: Sql, boxId: string): Promise<number> {
  const [row] = await admin<{ v: string }[]>`
    select current_value_cents::text as v from app.savings_box where id = ${boxId}`;
  return Number(row!.v);
}

/** The movements of a box, newest first, read by the migration owner. */
export async function movementsOf(admin: Sql, boxId: string) {
  const rows = await admin<
    { id: string; kind: string; amount: string; occurred_on: string; month: string }[]
  >`
    select id, kind, amount_cents::text as amount, to_char(occurred_on, 'YYYY-MM-DD') as occurred_on,
           to_char(month, 'YYYY-MM-DD') as month
    from app.savings_movement where box_id = ${boxId}
    order by occurred_on desc, id desc`;
  return rows.map((r) => ({ ...r, amount: Number(r.amount) }));
}

/** The marks of app.balance_dirty_log of `personId` ("YYYY-MM-DD" or null). */
export async function dirtyMarksOf(admin: Sql, personId: string): Promise<(string | null)[]> {
  const rows = await admin<{ from_month: string | null }[]>`
    select to_char(from_month, 'YYYY-MM-DD') as from_month
    from app.balance_dirty_log where person_id = ${personId}
    order by from_month nulls first`;
  return rows.map((r) => r.from_month);
}

/**
 * A starting wealth that starts in `month` (the start month never changes once written, so a past
 * start is inserted by the migration owner, as the U4 tests do).
 */
export async function arrangeWealthFrom(
  admin: Sql,
  personId: string,
  month: string,
  amountCents = 0,
): Promise<void> {
  await admin`insert into app.starting_wealth (person_id, amount_cents, start_month)
              values (${personId}, ${amountCents}, ${`${month}-01`}::date)`;
}
