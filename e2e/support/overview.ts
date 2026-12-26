import { randomUUID } from "node:crypto";
import { currentMonth } from "./ledger";
import { withAdmin } from "./organizers";

// U5 end-to-end helpers: transactions written straight into the U1 tables by the migration
// owner (unit-test-instructions, "Dados de teste"), so a summary of several months is arranged
// in one step, and the months the tests navigate to. Since intent 261206 (U1: BR4.1) every row
// is an expense: an organizer holds no income.

export interface Row {
  amountCents: number;
  category: string;
  occurredOn: string;
  description?: string | null;
}

/** "YYYY-MM" shifted by `count` months from the current month of São Paulo. */
export function monthFromNow(count: number): string {
  const [year, month] = currentMonth().split("-").map(Number) as [number, number];
  const index = year * 12 + (month - 1) + count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** The most recent November up to the current month (AC3.1.2). */
export function lastNovember(): string {
  const [year, month] = currentMonth().split("-").map(Number) as [number, number];
  return `${month >= 11 ? year : year - 1}-11`;
}

/** Writes `rows` in the organizer `organizerName` of the person with `email`. */
export async function addTransactions(
  email: string,
  organizerName: string,
  rows: readonly Row[],
): Promise<void> {
  await withAdmin(async (sql) => {
    const [space] = await sql<{ organizer_id: string; membership_id: string }[]>`
      select m.organizer_id, m.id as membership_id
      from app.membership m
      join app.organizer o on o.id = m.organizer_id
      join app.user_profile p on p.person_id = m.person_id
      where p.email = ${email} and o.name = ${organizerName} and m.status = 'active'`;
    if (!space) throw new Error(`no organizer ${organizerName} for the person`);
    for (const row of rows) {
      const [category] = await sql<{ id: string }[]>`
        select id from app.category
        where organizer_id = ${space.organizer_id} and name = ${row.category} and kind = 'expense'`;
      if (!category) throw new Error(`no category ${row.category}`);
      await sql`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                             occurred_on, description, author_membership_id,
                                             idempotency_key)
                values (${space.organizer_id}, 'expense', ${row.amountCents}, ${category.id},
                        ${row.occurredOn}, ${row.description ?? null}, ${space.membership_id},
                        ${randomUUID()})`;
    }
  });
}
