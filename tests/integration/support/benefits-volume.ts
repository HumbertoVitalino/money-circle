import { randomUUID } from "node:crypto";
import type { Sql, TestPerson } from "./db";
import { vacuumAnalyze } from "./income-split";
import { currentMonth, shiftMonth } from "./ledger";

// Intent 261206, U7: the reference volume of the plan and performance tests (performance
// requirements of U7, NFR1.65 to NFR1.68): the measured person with two benefits (VR and VA), 24
// recharges on each, and 36 months of use with 40 expenses a month paid with them, "Só minha", in
// three shared organizers of hers; and 200 background people with the same profile, so the indexes
// have other people's rows to skip. Written by the migration owner in one transaction, directly in
// the tables (the trigger zz_paid_with_benefit_guard still checks every mark: no caller, the
// author's own benefit, an expense "Só minha" without a card); deleted afterwards.

export interface BenefitsVolumeSize {
  months: number;
  expensesPerMonth: number;
  rechargesPerBenefit: number;
  background: number;
}

export const BENEFITS_REFERENCE_SIZE: BenefitsVolumeSize = {
  months: 36,
  expensesPerMonth: 40,
  rechargesPerBenefit: 24,
  background: 200,
};

export interface BenefitsVolume {
  person: TestPerson;
  tag: string;
  month: string;
  first: string;
  /** Her three shared organizers, "Casa Benefício 1" to "Casa Benefício 3". */
  casas: string[];
  /** Her membership in each of `casas`, in the same order. */
  memberships: string[];
  /** The first category ("Categoria 1") of each of `casas`, in the same order. */
  categories: string[];
  vrId: string;
  vaId: string;
}

const GENERATOR = `
do $$
declare
  v_person uuid := current_setting('reference.person_id')::uuid;
  v_tag text := current_setting('reference.tag');
  v_months int := current_setting('reference.months')::int;
  v_per_month int := current_setting('reference.expenses_per_month')::int;
  v_recharges int := current_setting('reference.recharges')::int;
  v_background int := current_setting('reference.background')::int;
  v_first date := to_date(current_setting('reference.first') || '-01', 'YYYY-MM-DD');
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_people uuid[];
  v_p uuid;
  v_k int;
  v_org uuid;
  v_mem uuid;
  v_casas uuid[];
  v_mems uuid[];
  v_cats uuid[];
  v_vr uuid;
  v_va uuid;
begin
  with created as (
    insert into auth.users (id, aud, role, email, created_at, updated_at)
    select gen_random_uuid(), 'authenticated', 'authenticated',
           v_tag || '-fundo-' || g || '@teste.local', now(), now()
    from generate_series(1, v_background) as g
    returning id, email
  )
  insert into app.user_profile (person_id, display_name, email, activated_at)
  select id, 'Pessoa de fora', email, now() from created;
  select array[v_person] || coalesce(array_agg(person_id order by email), '{}') into v_people
  from app.user_profile where email like v_tag || '-fundo-%';

  foreach v_p in array v_people loop
    v_casas := '{}';
    v_mems := '{}';
    v_cats := '{}';
    for v_k in 1..3 loop
      insert into app.organizer (name, kind, created_at)
      values ('Casa Benefício ' || v_k, 'shared', v_first) returning id into v_org;
      insert into app.membership (organizer_id, person_id, role, status)
      values (v_org, v_p, 'owner', 'active') returning id into v_mem;
      insert into app.category (organizer_id, name, kind, is_default, sort_order)
      select v_org, 'Categoria ' || c, 'expense', c = 1, c from generate_series(1, 4) as c;
      v_casas := v_casas || v_org;
      v_mems := v_mems || v_mem;
      v_cats := v_cats || array(select id from app.category
                                where organizer_id = v_org order by sort_order);
    end loop;

    insert into app.benefit (person_id, kind, name, created_at)
    values (v_p, 'vr', 'VR', v_first) returning id into v_vr;
    insert into app.benefit (person_id, kind, name, created_at)
    values (v_p, 'va', 'VA', v_first) returning id into v_va;

    -- The recharges: one a month on the first day, over the last months of the volume.
    insert into app.benefit_recharge (benefit_id, person_id, amount_cents, recharged_on,
                                      idempotency_key)
    select b.id, v_p, 80000, (v_first + make_interval(months => v_months - v_recharges + g - 1))::date,
           'vol-' || b.kind || '-' || g
    from generate_series(1, v_recharges) as g
    cross join (values (v_vr, 'vr'), (v_va, 'va')) as b(id, kind);

    -- The expenses: v_per_month a month over her three organizers, alternating VR and VA, days 1
    -- to 28, never after today.
    insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                 author_membership_id, idempotency_key, ownership,
                                 paid_with_benefit_id)
    select v_casas[1 + n % 3], 'expense', 500 + ((m * v_per_month + n) * 37) % 5000,
           v_cats[(n % 3) * 4 + 1 + (n / 3) % 4],
           least((v_first + make_interval(months => m))::date + ((n - 1) % 28), v_today),
           v_mems[1 + n % 3], gen_random_uuid(), 'author',
           case when n % 2 = 0 then v_vr else v_va end
    from generate_series(0, v_months - 1) as m
    cross join generate_series(1, v_per_month) as n;
  end loop;
end;
$$`;

export async function arrangeBenefitsVolume(
  admin: Sql,
  person: TestPerson,
  size: BenefitsVolumeSize = BENEFITS_REFERENCE_SIZE,
): Promise<BenefitsVolume> {
  const month = await currentMonth(admin);
  const first = shiftMonth(month, -(size.months - 1));
  const tag = `u7vol-${randomUUID().slice(0, 8)}`;
  await admin.begin(async (tx) => {
    await tx`insert into app.user_profile (person_id, display_name, email, activated_at)
             values (${person.id}, 'Pessoa de Referência', ${person.email}, now())
             on conflict (person_id) do nothing`;
    const settings: Record<string, string> = {
      "reference.person_id": person.id,
      "reference.tag": tag,
      "reference.first": first,
      "reference.months": String(size.months),
      "reference.expenses_per_month": String(size.expensesPerMonth),
      "reference.recharges": String(size.rechargesPerBenefit),
      "reference.background": String(size.background),
    };
    for (const [key, value] of Object.entries(settings)) {
      await tx`select set_config(${key}, ${value}, true)`;
    }
    await tx.unsafe(GENERATOR);
  });
  await vacuumAnalyze(admin, [
    "app.transaction",
    "app.benefit",
    "app.benefit_recharge",
    "app.organizer",
    "app.membership",
    "app.category",
    "app.user_profile",
  ]);
  const casas = await admin<{ organizer: string; membership: string; category: string }[]>`
    select o.id as organizer, m.id as membership,
           (select c.id from app.category c where c.organizer_id = o.id
            order by c.sort_order limit 1) as category
    from app.membership m join app.organizer o on o.id = m.organizer_id
    where m.person_id = ${person.id} and m.status = 'active' and o.name like 'Casa Benefício %'
    order by o.name`;
  const benefits = await admin<{ id: string; kind: string }[]>`
    select id, kind from app.benefit where person_id = ${person.id} and archived_at is null`;
  return {
    person,
    tag,
    month,
    first,
    casas: casas.map((c) => c.organizer),
    memberships: casas.map((c) => c.membership),
    categories: casas.map((c) => c.category),
    vrId: benefits.find((b) => b.kind === "vr")!.id,
    vaId: benefits.find((b) => b.kind === "va")!.id,
  };
}

/** Deletes every row of the volume: the organizers, benefits and summaries, and the people. */
export async function dropBenefitsVolume(admin: Sql, volume: BenefitsVolume): Promise<void> {
  const people = await admin<{ id: string }[]>`
    select person_id as id from app.user_profile where email like ${`${volume.tag}-%`}`;
  const personIds = [volume.person.id, ...people.map((p) => p.id)];
  const organizers = (
    await admin<{ id: string }[]>`
      select distinct organizer_id as id from app.membership
      where person_id = any(${personIds}::uuid[])`
  ).map((o) => o.id);
  await admin.begin(async (tx) => {
    await tx`delete from app.transaction where organizer_id = any(${organizers}::uuid[])`;
    await tx`delete from app.recurring_series where organizer_id = any(${organizers}::uuid[])`;
    await tx`delete from app.category where organizer_id = any(${organizers}::uuid[])`;
    await tx`delete from app.membership_exit where organizer_id = any(${organizers}::uuid[])`;
    await tx`delete from app.membership where organizer_id = any(${organizers}::uuid[])`;
    await tx`delete from app.organizer where id = any(${organizers}::uuid[])`;
    await tx`delete from app.benefit_recharge where person_id = any(${personIds}::uuid[])`;
    await tx`delete from app.benefit where person_id = any(${personIds}::uuid[])`;
    // ADR-012: the deletes above invalidate the stored summary (marks); both go last.
    await tx`delete from app.balance_month_summary where person_id = any(${personIds}::uuid[])`;
    await tx`delete from app.balance_dirty_log where person_id = any(${personIds}::uuid[])`;
    await tx`delete from app.user_profile where person_id = any(${people.map((p) => p.id)}::uuid[])`;
    await tx`delete from auth.users where email like ${`${volume.tag}-%`}`;
  });
}
