import { randomUUID } from "node:crypto";
import type { Sql, TestPerson } from "./db";
import { vacuumAnalyze } from "./income-split";
import { currentMonth, shiftMonth } from "./ledger";

// Intent 261206, U6: the reference volume of the plan and performance tests (NFR1.58 to NFR1.60,
// NFR1.64): the measured person with her starting wealth from the first of 36 months, 20 boxes and
// 30 movements a month spread over them; and the background people, each with 2 boxes and 3
// movements a month, so the indexes have other people's rows to skip. Written by the migration
// owner, directly in the tables (the functions would take one call per row), with values that keep
// every box at or above zero; deleted afterwards.

export interface SavingsVolumeSize {
  months: number;
  boxes: number;
  movementsPerMonth: number;
  background: number;
}

export const SAVINGS_REFERENCE_SIZE: SavingsVolumeSize = {
  months: 36,
  boxes: 20,
  movementsPerMonth: 30,
  background: 500,
};

export interface SavingsVolume {
  person: TestPerson;
  tag: string;
  month: string;
  first: string;
  /** Her boxes, by name ("Caixinha 01" to "Caixinha 20"). */
  boxIds: string[];
}

export async function arrangeSavingsVolume(
  admin: Sql,
  person: TestPerson,
  size: SavingsVolumeSize = SAVINGS_REFERENCE_SIZE,
): Promise<SavingsVolume> {
  const month = await currentMonth(admin);
  const first = shiftMonth(month, -(size.months - 1));
  const tag = `u6vol-${randomUUID().slice(0, 8)}`;
  await admin.begin(async (tx) => {
    await tx`insert into app.user_profile (person_id, display_name, email, activated_at)
             values (${person.id}, 'Pessoa de Referência', ${person.email}, now())
             on conflict (person_id) do nothing`;
    await tx`insert into app.starting_wealth (person_id, amount_cents, start_month)
             values (${person.id}, 1000000, ${`${first}-01`}::date)
             on conflict do nothing`;
    // Her boxes, with a value large enough for every redemption of the tests.
    await tx`insert into app.savings_box (person_id, name, current_value_cents)
             select ${person.id}, 'Caixinha ' || lpad(g::text, 2, '0'), 1000000000
             from generate_series(1, ${size.boxes}) as g`;
    // Her movements: `movementsPerMonth` a month over the boxes, days 1 to 28, before today.
    await tx`
      insert into app.savings_movement (box_id, person_id, kind, amount_cents, occurred_on, month,
                                        idempotency_key)
      select b.id, ${person.id}, case when n % 4 = 0 then 'redeem' else 'invest' end,
             1000 + n, d.day, date_trunc('month', d.day::timestamp)::date,
             'vol-' || m || '-' || n
      from generate_series(0, ${size.months - 1}) as m
      cross join generate_series(1, ${size.movementsPerMonth}) as n
      cross join lateral (
        select least((${`${first}-01`}::date + make_interval(months => m))::date
                       + ((n - 1) % 28),
                     (now() at time zone 'America/Sao_Paulo')::date) as day
      ) d
      join lateral (
        select id from app.savings_box
        where person_id = ${person.id}
        order by name offset ((n - 1) % ${size.boxes}) limit 1
      ) b on true`;
    // The background people, with their boxes and movements.
    await tx`
      with people as (
        insert into auth.users (id, aud, role, email, created_at, updated_at)
        select gen_random_uuid(), 'authenticated', 'authenticated',
               ${tag} || '-fundo-' || g || '@teste.local', now(), now()
        from generate_series(1, ${size.background}) as g
        returning id, email
      )
      insert into app.user_profile (person_id, display_name, email, activated_at)
      select id, 'Pessoa de fora', email, now() from people`;
    await tx`
      insert into app.savings_box (person_id, name, current_value_cents)
      select p.person_id, 'Fundo ' || g, 1000000000
      from app.user_profile p cross join generate_series(1, 2) as g
      where p.email like ${`${tag}-fundo-%`}`;
    await tx`
      insert into app.savings_movement (box_id, person_id, kind, amount_cents, occurred_on, month,
                                        idempotency_key)
      select b.id, b.person_id, 'invest', 500, d.day, date_trunc('month', d.day::timestamp)::date,
             'fundo-' || b.id || '-' || m || '-' || n
      from app.savings_box b
      join app.user_profile p on p.person_id = b.person_id and p.email like ${`${tag}-fundo-%`}
      cross join generate_series(0, ${size.months - 1}) as m
      cross join generate_series(1, 3) as n
      cross join lateral (
        select least((${`${first}-01`}::date + make_interval(months => m))::date + n,
                     (now() at time zone 'America/Sao_Paulo')::date) as day
      ) d
      where b.name = 'Fundo 1' or n = 1`;
  });
  await vacuumAnalyze(admin, ["app.savings_box", "app.savings_movement", "app.user_profile"]);
  const boxes = await admin<{ id: string }[]>`
    select id from app.savings_box where person_id = ${person.id} order by name`;
  return { person, tag, month, first, boxIds: boxes.map((b) => b.id) };
}

/** Deletes every row of the volume: her savings, wealth and summary, and the background people. */
export async function dropSavingsVolume(admin: Sql, volume: SavingsVolume): Promise<void> {
  const people = await admin<{ id: string }[]>`
    select person_id as id from app.user_profile where email like ${`${volume.tag}-%`}`;
  const personIds = [volume.person.id, ...people.map((p) => p.id)];
  await admin.begin(async (tx) => {
    await tx`delete from app.savings_movement where person_id = any(${personIds}::uuid[])`;
    await tx`delete from app.savings_box where person_id = any(${personIds}::uuid[])`;
    await tx`delete from app.balance_month_summary where person_id = any(${personIds}::uuid[])`;
    await tx`delete from app.balance_dirty_log where person_id = any(${personIds}::uuid[])`;
    await tx`delete from app.starting_wealth where person_id = ${volume.person.id}`;
    await tx`delete from app.user_profile where person_id = any(${people.map((p) => p.id)}::uuid[])`;
    await tx`delete from auth.users where email like ${`${volume.tag}-%`}`;
  });
}
