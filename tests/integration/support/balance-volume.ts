import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Sql, TestPerson } from "./db";
import { vacuumAnalyze } from "./income-split";
import { currentMonth, shiftMonth } from "./ledger";

// Intent 261206, U4: loads the reference volume of Q1 (u4-balance/reference-volume.sql) for the
// measured person, and deletes it afterwards (the performance and plan tests' afterAll).

const GENERATOR = new URL("../u4-balance/reference-volume.sql", import.meta.url);

export interface BalanceVolume {
  person: TestPerson;
  month: string;
  first: string;
  tag: string;
  /** Her three shared organizers, in the order of their names. */
  casas: string[];
  pessoal: string;
}

export interface VolumeSize {
  months: number;
  expenses: number;
  personal: number;
  background: number;
}

export const REFERENCE_SIZE: VolumeSize = {
  months: 36,
  expenses: 10_000,
  personal: 1_000,
  background: 1_000,
};

export async function arrangeBalanceVolume(
  admin: Sql,
  person: TestPerson,
  size: VolumeSize = REFERENCE_SIZE,
): Promise<BalanceVolume> {
  const month = await currentMonth(admin);
  const tag = `u4vol-${randomUUID().slice(0, 8)}`;
  const generator = readFileSync(GENERATOR, "utf8");
  await admin.begin(async (tx) => {
    const settings: Record<string, string> = {
      "reference.person_id": person.id,
      "reference.tag": tag,
      "reference.month": month,
      "reference.months": String(size.months),
      "reference.expenses": String(size.expenses),
      "reference.personal": String(size.personal),
      "reference.background": String(size.background),
      // Intent 261206, U5 (NFR2.34 (3)): the generator writes installment rows, which only the
      // mark of app.write_installments lets through; the migration owner sets it as that function
      // does, and the card trigger copies the purchase's card (step 2).
      "app.installments_write": "on",
    };
    for (const [key, value] of Object.entries(settings)) {
      await tx`select set_config(${key}, ${value}, true)`;
    }
    await tx.unsafe(generator);
  });
  await vacuumAnalyze(admin, [
    "app.transaction",
    "app.recurring_series",
    "app.installment_purchase",
    "app.membership",
    "app.membership_exit",
    "app.organizer",
    "app.category",
    "app.income_source",
    "app.income_source_amount",
    "app.income_source_adjustment",
    "app.income_one_off",
    "app.income_sharing_settings",
    "app.starting_wealth",
  ]);
  const organizers = await admin<{ id: string; kind: string }[]>`
    select o.id, o.kind from app.organizer o
    join app.membership m on m.organizer_id = o.id
    where m.person_id = ${person.id} and m.status = 'active'
    order by o.name`;
  return {
    person,
    month,
    first: shiftMonth(month, -(size.months - 1)),
    tag,
    casas: organizers.filter((o) => o.kind === "shared").map((o) => o.id),
    pessoal: organizers.find((o) => o.kind === "personal")!.id,
  };
}

/** Deletes every row of the volume: her organizers, her income and wealth, and the other people. */
export async function dropBalanceVolume(admin: Sql, volume: BalanceVolume): Promise<void> {
  const people = await admin<{ id: string }[]>`
    select person_id as id from app.user_profile where email like ${`${volume.tag}-%`}`;
  const personIds = [volume.person.id, ...people.map((p) => p.id)];
  const organizers = (
    await admin<{ id: string }[]>`
      select distinct organizer_id as id from app.membership
      where person_id = any(${personIds}::uuid[])`
  ).map((o) => o.id);
  await admin.begin(async (tx) => {
    await tx`delete from app.split_snapshot_share where snapshot_id in (
               select id from app.split_snapshot where organizer_id = any(${organizers}::uuid[]))`;
    await tx`delete from app.split_snapshot where organizer_id = any(${organizers}::uuid[])`;
    await tx`delete from app.income_sharing_settings where organizer_id = any(${organizers}::uuid[])`;
    await tx`delete from app.transaction where organizer_id = any(${organizers}::uuid[])`;
    await tx`delete from app.recurring_series where organizer_id = any(${organizers}::uuid[])`;
    await tx`delete from app.installment_purchase where organizer_id = any(${organizers}::uuid[])`;
    await tx`delete from app.category where organizer_id = any(${organizers}::uuid[])`;
    await tx`delete from app.membership_exit where organizer_id = any(${organizers}::uuid[])`;
    await tx`delete from app.membership where organizer_id = any(${organizers}::uuid[])`;
    await tx`delete from app.organizer where id = any(${organizers}::uuid[])`;
    await tx`delete from app.income_one_off where person_id = any(${personIds}::uuid[])`;
    await tx`delete from app.income_source where person_id = any(${personIds}::uuid[])`;
    await tx`delete from app.starting_wealth where person_id = any(${personIds}::uuid[])`;
    await tx`delete from app.card where person_id = any(${personIds}::uuid[])`;
    // ADR-012: the deletes above invalidate the stored summary (marks); both go last.
    await tx`delete from app.balance_month_summary where person_id = any(${personIds}::uuid[])`;
    await tx`delete from app.balance_dirty_log where person_id = any(${personIds}::uuid[])`;
    await tx`delete from app.user_profile where person_id = any(${personIds}::uuid[])`;
    await tx`delete from auth.users where email like ${`${volume.tag}-%`}`;
  });
}
