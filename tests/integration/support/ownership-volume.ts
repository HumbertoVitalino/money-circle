import { randomUUID } from "node:crypto";
import { asPerson, type Sql } from "./db";
import {
  arrangeSplitCasa,
  backdateOrganizer,
  type SplitCasa,
  type SplitMember,
  vacuumAnalyze,
} from "./income-split";
import { arrangeCard, arrangePurchase, arrangeSeries, currentMonth, shiftMonth } from "./ledger";
import { arrangeMember, arrangeShared } from "./organizers";

// Intent 261206, U3: the reference volume of Q1 for the plan and performance tests
// (unit-test-instructions.md "Desempenho e plano"), generated in the test and deleted at the end.
// - The volume: 10 people, members of the same 10 shared organizers created 36 months ago; 10.000
//   expenses in each organizer over the 36 months, 20% "Só de [nome]" (5 pending and 5 refused in
//   each organizer, so 50 and 50, the rest confirmed), 20% "Só minha" and the rest Dividida; 20
//   series with their occurrences and 50 purchases of 12 installments.
// - The background: 1.000 other organizers of one person each, with 20 expenses, 2 series and a
//   purchase each, so the indexes are chosen against tables that are not small.
// The expenses are written by the migration owner through the restricted path of the trigger
// (the mark app.ledger_confirmation_write, as the restricted functions), so the situation comes
// as generated; the series and purchases go through the functions of U4, as a member.

export const VOLUME_PEOPLE = 10;
export const EXPENSES_PER_ORGANIZER = 10_000;
export const BACKGROUND_ORGANIZERS = 1_000;

export interface OwnershipVolume {
  month: string;
  first: string;
  /** The 10 shared organizers; the people are in the same order in each. */
  casas: SplitCasa[];
  /** The 10 people, with their membership in casas[0]. */
  people: SplitMember[];
  seriesIds: string[];
  purchaseIds: string[];
  tag: string;
}

/** The expenses of one organizer, in bulk, through the restricted path (see above). */
async function bulkExpenses(admin: Sql, casa: SplitCasa, first: string): Promise<void> {
  const ids = casa.members.map((m) => m.membershipId);
  await admin.begin(async (tx) => {
    await tx`select set_config('app.ledger_confirmation_write', 'on', true)`;
    await tx`
      insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                   author_membership_id, idempotency_key, ownership,
                                   owner_membership_id, confirmation_status,
                                   confirmation_answered_at)
      select ${casa.organizerId}, 'expense', 1 + (g * 7907 % 50000), ${casa.categoryId},
             ${`${first}-01`}::date + (g % 1080),
             (${ids}::uuid[])[1 + g % 10], gen_random_uuid(),
             case when g % 5 = 0 then 'member' when g % 5 = 1 then 'author' else 'split' end,
             case when g % 5 = 0
                  then (${ids}::uuid[])[1 + (g % 10 + 1 + (g / 10) % 9) % 10] end,
             case when g % 5 = 0 then
               case when g <= 25 then 'pending' when g <= 50 then 'refused' else 'confirmed' end
             end,
             case when g % 5 = 0 and g > 25 then now() end
      from generate_series(1, ${EXPENSES_PER_ORGANIZER}) as g`;
  });
}

/** 1.000 other organizers, one person each, with their expenses, series and purchase. */
async function arrangeBackground(admin: Sql, tag: string, first: string): Promise<void> {
  await admin`
    with people as (
      insert into auth.users (id, aud, role, email, created_at, updated_at)
      select gen_random_uuid(), 'authenticated', 'authenticated', ${tag} || '-' || g || '@teste.local',
             now(), now()
      from generate_series(1, ${BACKGROUND_ORGANIZERS}) as g
      returning id, email
    ),
    profiles as (
      insert into app.user_profile (person_id, display_name, email, activated_at)
      select id, 'Pessoa de fora', email, now() from people
      returning person_id
    ),
    organizers as (
      insert into app.organizer (name, kind)
      select 'Fundo ' || person_id, 'shared' from profiles
      returning id, name
    ),
    memberships as (
      insert into app.membership (organizer_id, person_id, role, status)
      select o.id, p.person_id, 'owner', 'active'
      from organizers o join profiles p on o.name = 'Fundo ' || p.person_id
      returning id, organizer_id, person_id
    ),
    categories as (
      insert into app.category (organizer_id, name, kind, is_default, sort_order)
      select organizer_id, 'Moradia', 'expense', true, 0 from memberships
      returning id, organizer_id
    ),
    cards as (
      insert into app.card (person_id, name, closing_day)
      select person_id, 'Cartão', 5 from memberships
      returning id, person_id
    ),
    series as (
      insert into app.recurring_series (organizer_id, kind, amount_cents, category_id,
                                        day_of_month, start_month, last_materialized_month,
                                        author_membership_id, ownership)
      select m.organizer_id, 'expense', 10000, c.id, 10, ${first}, ${first}, m.id, 'split'
      from memberships m join categories c on c.organizer_id = m.organizer_id,
           generate_series(1, 2)
      returning id
    ),
    purchases as (
      insert into app.installment_purchase (organizer_id, total_amount_cents, installment_count,
                                            card_id, purchased_on, first_installment_month,
                                            category_id, author_membership_id, closing_day_used,
                                            idempotency_key, ownership)
      select m.organizer_id, 120000, 12, k.id, ${`${first}-02`}::date, ${first},
             c.id, m.id, 5, gen_random_uuid(), 'split'
      from memberships m
      join categories c on c.organizer_id = m.organizer_id
      join cards k on k.person_id = m.person_id
      returning id
    )
    insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                 author_membership_id, idempotency_key, ownership)
    select m.organizer_id, 'expense', 1000 + g, c.id, ${`${first}-01`}::date + (g * 53 % 1080),
           m.id, gen_random_uuid(), 'split'
    from memberships m join categories c on c.organizer_id = m.organizer_id,
         generate_series(1, 20) as g`;
}

export async function arrangeOwnershipVolume(appServer: Sql, admin: Sql): Promise<OwnershipVolume> {
  const month = await currentMonth(admin);
  const first = shiftMonth(month, -35);
  const tag = `u3vol-${randomUUID().slice(0, 8)}`;
  const home = await arrangeSplitCasa(
    appServer,
    admin,
    Array.from({ length: VOLUME_PEOPLE }, (_, i) => `Pessoa ${i}`),
  );
  const people = home.members;
  const casas: SplitCasa[] = [home];
  for (let i = 1; i < 10; i += 1) {
    const shared = await arrangeShared(appServer, people[0]!.person, `Grupo ${i}`);
    const categoryId = randomUUID();
    await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
                values (${categoryId}, ${shared.organizerId}, 'Moradia', 'expense', true, 0)`;
    const members: SplitMember[] = [
      { person: people[0]!.person, membershipId: shared.ownerMembershipId },
    ];
    for (const [index, member] of people.slice(1).entries()) {
      members.push({
        person: member.person,
        membershipId: await arrangeMember(
          admin,
          shared.organizerId,
          member.person,
          new Date(Date.now() + (index + 1) * 1_000),
        ),
      });
    }
    casas.push({ organizerId: shared.organizerId, categoryId, members });
  }
  for (const casa of casas) {
    await backdateOrganizer(admin, casa.organizerId, first);
    await bulkExpenses(admin, casa, first);
  }

  // 20 series (2 per organizer) since the first month: Dividida, and "Só de" Pessoa 1 confirmed
  // in the first organizer; the occurrences come from app.ensure_series_month.
  const seriesIds: string[] = [];
  for (const [index, casa] of casas.entries()) {
    for (let k = 0; k < 2; k += 1) {
      seriesIds.push(
        await arrangeSeries(admin, {
          organizerId: casa.organizerId,
          authorMembershipId: casa.members[0]!.membershipId,
          categoryId: casa.categoryId,
          startMonth: first,
          amountCents: 150_000 + index * 10 + k,
        }),
      );
    }
  }
  await admin.begin(async (tx) => {
    await tx`select set_config('app.ledger_confirmation_write', 'on', true)`;
    await tx`update app.recurring_series s
             set ownership = 'member', owner_membership_id = ${casas[0]!.members[1]!.membershipId},
                 confirmation_status = 'confirmed', confirmation_answered_at = now()
             where s.id = ${seriesIds[1]!}`;
    await tx`update app.recurring_series set ownership = 'split'
             where id = any(${seriesIds}::uuid[]) and ownership is null`;
  });
  for (const casa of casas) {
    await asPerson(
      appServer,
      casa.members[0]!.person.id,
      (tx) => tx`select app.ensure_series_month(${casa.organizerId}::uuid, ${month})`,
    );
  }

  // 50 purchases of 12 installments (5 per organizer), by Pessoa 0 with her card.
  const cardId = await arrangeCard(appServer, people[0]!.person, { closingDay: 5 });
  const purchaseIds: string[] = [];
  for (const casa of casas) {
    for (let k = 0; k < 5; k += 1) {
      purchaseIds.push(
        await arrangePurchase(appServer, people[0]!.person, {
          organizerId: casa.organizerId,
          authorMembershipId: casa.members[0]!.membershipId,
          categoryId: casa.categoryId,
          cardId,
          closingDay: 5,
          totalAmountCents: 120_000 + k,
          installmentCount: 12,
          purchasedOn: `${shiftMonth(month, -6)}-0${k + 1}`,
        }),
      );
    }
  }

  await arrangeBackground(admin, tag, first);
  await vacuumAnalyze(admin, [
    "app.transaction",
    "app.recurring_series",
    "app.installment_purchase",
    "app.membership",
    "app.organizer",
    "app.category",
  ]);
  return { month, first, casas, people, seriesIds, purchaseIds, tag };
}

/** Deletes the volume and the background (the generator's afterAll). */
export async function dropOwnershipVolume(admin: Sql, volume: OwnershipVolume): Promise<void> {
  const background = await admin<{ id: string }[]>`
    select m.organizer_id as id from app.membership m
    join app.user_profile p on p.person_id = m.person_id
    where p.email like ${`${volume.tag}-%`}`;
  const organizers = [...volume.casas.map((c) => c.organizerId), ...background.map((b) => b.id)];
  await admin`delete from app.transaction where organizer_id = any(${organizers}::uuid[])`;
  await admin`delete from app.recurring_series where organizer_id = any(${organizers}::uuid[])`;
  await admin`delete from app.installment_purchase where organizer_id = any(${organizers}::uuid[])`;
  await admin`delete from app.category where organizer_id = any(${organizers}::uuid[])`;
  await admin`delete from app.membership where organizer_id = any(${organizers}::uuid[])`;
  await admin`delete from app.organizer where id = any(${organizers}::uuid[])`;
  await admin`delete from app.card where person_id in (
                select person_id from app.user_profile where email like ${`${volume.tag}-%`})`;
  // Intent 261206, U4 (ADR-012): the deletes above mark the stored summary of these people.
  await admin`delete from app.balance_month_summary where person_id in (
                select person_id from app.user_profile where email like ${`${volume.tag}-%`})`;
  await admin`delete from app.balance_dirty_log where person_id in (
                select person_id from app.user_profile where email like ${`${volume.tag}-%`})`;
  await admin`delete from app.user_profile where email like ${`${volume.tag}-%`}`;
  await admin`delete from auth.users where email like ${`${volume.tag}-%`}`;
}
