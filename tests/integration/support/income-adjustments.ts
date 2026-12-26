import { randomUUID } from "node:crypto";
import { asPerson, type Sql, type TxSql } from "./db";
import { firstDay, lockProfile } from "./income-split";

// Intent 261206, U2: the month adjustments and the one-off incomes written by the person herself
// under Row Level Security, as the repository does (the per-person lock first for an adjustment,
// BR1.10; no lock for a one-off income, whose repetition the unique key absorbs, BR2.4).

/** The adjustment of `sourceId` in `month` (replaces the one of that month, BR1.3). */
export function upsertAdjustment(tx: TxSql, sourceId: string, month: string, amountCents: number) {
  return tx`insert into app.income_source_adjustment (source_id, month, amount_cents)
            values (${sourceId}, ${firstDay(month)}, ${amountCents})
            on conflict (source_id, month)
            do update set amount_cents = excluded.amount_cents, updated_at = now()`;
}

/** An adjustment written by the person herself, with her lock. */
export function adjustSource(
  appServer: Sql,
  person: { person: { id: string } } | { id: string },
  sourceId: string,
  month: string,
  amountCents: number,
): Promise<unknown> {
  const personId = "person" in person ? person.person.id : person.id;
  return asPerson(appServer, personId, async (tx) => {
    await lockProfile(tx, personId);
    return upsertAdjustment(tx, sourceId, month, amountCents);
  });
}

export interface OneOffInput {
  receivedOn: string;
  amountCents: number;
  description?: string;
  idempotencyKey?: string;
}

/** A one-off income row of `personId`, inside an open transaction. */
export async function insertOneOff(
  tx: TxSql,
  personId: string,
  input: OneOffInput,
): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into app.income_one_off (person_id, received_on, amount_cents, description,
                                    idempotency_key)
    values (${personId}, ${input.receivedOn}, ${input.amountCents},
            ${input.description ?? "Bônus"}, ${input.idempotencyKey ?? randomUUID()})
    returning id`;
  return row!.id;
}

/** A one-off income written by the person herself. */
export function addOneOff(
  appServer: Sql,
  person: { person: { id: string } } | { id: string },
  input: OneOffInput,
): Promise<string> {
  const personId = "person" in person ? person.person.id : person.id;
  return asPerson(appServer, personId, (tx) => insertOneOff(tx, personId, input));
}

/** How many adjustments and one-offs a person has, read by the migration owner. */
export async function incomeRowsOf(admin: Sql, personId: string) {
  const [row] = await admin<{ adjustments: number; oneOffs: number }[]>`
    select (select count(*)::int from app.income_source_adjustment j
              join app.income_source s on s.id = j.source_id
              where s.person_id = ${personId}) as adjustments,
           (select count(*)::int from app.income_one_off o
              where o.person_id = ${personId}) as "oneOffs"`;
  return row!;
}
