-- Intent 261206, U4: the reference volume of Q1 (performance-requirements.md; NFR1.32 to NFR1.46),
-- for the performance and plan tests and for the Lighthouse of the panel in `npm run verify`
-- (scripts/lighthouse-dashboard.mjs). Run by the migration owner in one transaction, after the
-- caller set these transaction-local settings:
--   reference.person_id   the measured person: an existing auth.users row (her profile and her
--                         Pessoal are created here when missing);
--   reference.tag         the prefix of the emails of every other person created here;
--   reference.month       the current month, "YYYY-MM";
--   reference.months      how many months of history, the current one included (36);
--   reference.expenses    the expenses of each shared organizer (10.000);
--   reference.personal    the expenses of her Pessoal (1.000);
--   reference.background  the organizers of other people (1.000).
-- What it writes:
--   - three shared organizers created in the first month, each with her as owner and 9 other
--     members, 15 categories, the expenses over the months (20% "Só de [nome]": in the first one
--     50 pending for her and 50 refused of hers, the rest confirmed; 20% "Só minha"; the rest
--     Dividida), 20 series with every occurrence and 50 purchases of 12 installments;
--   - her Pessoal with its expenses;
--   - her 3 income sources with 1 adjustment and 1 one-off income a month, 1 source of each other
--     member, everyone's consent in the three organizers;
--   - her starting wealth informed in the first month;
--   - the background: one organizer per other person, with 20 expenses, 2 series and a purchase.
-- The expenses go through the restricted path of the ownership guard (app.ledger_confirmation_write
-- for the migration owner), so the states stay as generated.
do $$
declare
  v_person uuid := current_setting('reference.person_id')::uuid;
  v_tag text := current_setting('reference.tag');
  v_month text := current_setting('reference.month');
  v_months int := current_setting('reference.months')::int;
  v_expenses int := current_setting('reference.expenses')::int;
  v_personal_count int := current_setting('reference.personal')::int;
  v_background int := current_setting('reference.background')::int;
  v_current date := to_date(v_month || '-01', 'YYYY-MM-DD');
  v_first date := (to_date(v_month || '-01', 'YYYY-MM-DD')
                   - make_interval(months => v_months - 1))::date;
  v_first_month text := to_char(v_first, 'YYYY-MM');
  v_span int := greatest(1, current_date - v_first);
  v_email text;
  v_personal uuid;
  v_personal_membership uuid;
  v_personal_category uuid;
  v_card uuid;
  v_people uuid[];
  v_organizer uuid;
  v_ids uuid[];
  v_categories uuid[];
  v_index int;
  v_source uuid;
begin
  perform set_config('app.ledger_confirmation_write', 'on', true);

  -- Her profile and her Pessoal, as the activation writes them.
  select email into v_email from auth.users where id = v_person;
  if v_email is null then
    raise exception 'reference.person_id is not an auth user';
  end if;
  insert into app.user_profile (person_id, display_name, email, activated_at)
  values (v_person, 'Pessoa de Referência', v_email, now())
  on conflict (person_id) do nothing;
  select o.id into v_personal from app.organizer o where o.personal_owner_id = v_person;
  if v_personal is null then
    insert into app.organizer (name, kind, personal_owner_id)
    values ('Pessoal', 'personal', v_person) returning id into v_personal;
    insert into app.membership (organizer_id, person_id, role, status)
    values (v_personal, v_person, 'owner', 'active');
  end if;
  update app.organizer set created_at = v_first where id = v_personal;
  select m.id into v_personal_membership from app.membership m
  where m.organizer_id = v_personal and m.person_id = v_person and m.status = 'active';
  insert into app.category (organizer_id, name, kind, is_default, sort_order)
  select v_personal, 'Referência ' || c, 'expense', false, 100 + c from generate_series(1, 15) as c;
  select array_agg(id order by sort_order) into v_categories from app.category
  where organizer_id = v_personal and name like 'Referência %';
  insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                               author_membership_id, idempotency_key)
  select v_personal, 'expense', 500 + (g * 7919 % 30000), v_categories[1 + g % 15],
         v_first + (g % v_span), v_personal_membership, gen_random_uuid()
  from generate_series(1, v_personal_count) as g;

  insert into app.card (person_id, name, closing_day) values (v_person, 'Cartão Referência', 5)
  returning id into v_card;

  -- The 9 other members.
  with created as (
    insert into auth.users (id, aud, role, email, created_at, updated_at)
    select gen_random_uuid(), 'authenticated', 'authenticated',
           v_tag || '-membro-' || g || '@teste.local', now(), now()
    from generate_series(1, 9) as g
    returning id, email
  )
  insert into app.user_profile (person_id, display_name, email, activated_at)
  select id, 'Membro ' || split_part(split_part(email, '-membro-', 2), '@', 1), email, now()
  from created;
  select array_agg(person_id order by email) into v_people from app.user_profile
  where email like v_tag || '-membro-%';

  for v_index in 1..3 loop
    insert into app.organizer (name, kind, created_at)
    values ('Casa Referência ' || v_index, 'shared', v_first) returning id into v_organizer;
    insert into app.membership (organizer_id, person_id, role, status)
    values (v_organizer, v_person, 'owner', 'active');
    insert into app.membership (organizer_id, person_id, role, status, joined_at)
    select v_organizer, p, 'member', 'active', now() + make_interval(secs => k)
    from unnest(v_people) with ordinality as u(p, k);
    -- ids[1] is her membership; the others follow the order of the people.
    select array_agg(m.id order by (m.person_id <> v_person), m.joined_at) into v_ids
    from app.membership m where m.organizer_id = v_organizer;
    insert into app.income_sharing_settings (membership_id, organizer_id)
    select unnest(v_ids), v_organizer;
    insert into app.category (organizer_id, name, kind, is_default, sort_order)
    select v_organizer, 'Categoria ' || c, 'expense', c = 1, c from generate_series(1, 15) as c;
    select array_agg(id order by sort_order) into v_categories from app.category
    where organizer_id = v_organizer;

    insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                 author_membership_id, idempotency_key, ownership,
                                 owner_membership_id, confirmation_status,
                                 confirmation_answered_at)
    select v_organizer, 'expense', 1 + (g * 7907 % 50000), v_categories[1 + g % 15],
           v_first + (g % v_span),
           case when v_index = 1 and g % 5 = 0 and g <= 250 then v_ids[2 + g % 9]
                when v_index = 1 and g % 5 = 0 and g <= 500 then v_ids[1]
                else v_ids[1 + g % 10] end,
           gen_random_uuid(),
           case when g % 5 = 0 then 'member' when g % 5 = 1 then 'author' else 'split' end,
           case when g % 5 <> 0 then null
                when v_index = 1 and g <= 250 then v_ids[1]
                when v_index = 1 and g <= 500 then v_ids[2 + g % 9]
                else v_ids[1 + (g % 10 + 1 + (g / 10) % 9) % 10] end,
           case when g % 5 <> 0 then null
                when v_index = 1 and g <= 250 then 'pending'
                when v_index = 1 and g <= 500 then 'refused'
                else 'confirmed' end,
           case when g % 5 = 0 and not (v_index = 1 and g <= 250) then now() end
    from generate_series(1, v_expenses) as g;

    -- 20 series since the first month, Dividida, with every occurrence up to this month.
    with series as (
      insert into app.recurring_series (organizer_id, kind, amount_cents, category_id,
                                        day_of_month, start_month, last_materialized_month,
                                        author_membership_id, ownership)
      select v_organizer, 'expense', 150000 + k, v_categories[1 + k % 15], 10, v_first_month,
             v_month, v_ids[1], 'split'
      from generate_series(1, 20) as k
      returning id, amount_cents, category_id
    )
    insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                 author_membership_id, recurring_series_id, occurrence_month,
                                 ownership)
    select v_organizer, 'expense', s.amount_cents, s.category_id,
           (v_first + make_interval(months => m))::date + 9, v_ids[1], s.id,
           to_char(v_first + make_interval(months => m), 'YYYY-MM'), 'split'
    from series s, generate_series(0, v_months - 1) as m;

    -- 50 purchases of 12 installments with her card, Dividida.
    with purchases as (
      insert into app.installment_purchase (organizer_id, total_amount_cents, installment_count,
                                            card_id, purchased_on, first_installment_month,
                                            category_id, author_membership_id, closing_day_used,
                                            idempotency_key, ownership)
      select v_organizer, 120000, 12, v_card, v_first + k * (v_span / 51),
             to_char(v_first + k * (v_span / 51), 'YYYY-MM'), v_categories[1 + k % 15],
             v_ids[1], 5, gen_random_uuid(), 'split'
      from generate_series(1, 50) as k
      returning id, purchased_on, category_id
    )
    insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                 author_membership_id, installment_purchase_id,
                                 installment_number, ownership)
    select v_organizer, 'expense', 10000, p.category_id,
           (date_trunc('month', p.purchased_on) + make_interval(months => n - 1))::date + 4,
           v_ids[1], p.id, n, 'split'
    from purchases p, generate_series(1, 12) as n;
  end loop;

  -- Her 3 sources, 1 adjustment and 1 one-off income a month; 1 source of each other member.
  for v_index in 1..3 loop
    insert into app.income_source (person_id, name, start_month)
    values (v_person, 'Fonte ' || v_index, v_first) returning id into v_source;
    insert into app.income_source_amount (source_id, from_month, amount_cents)
    values (v_source, v_first, 100000 * (6 - v_index));
    if v_index = 1 then
      insert into app.income_source_adjustment (source_id, month, amount_cents)
      select v_source, (v_first + make_interval(months => m))::date, 450000 + m
      from generate_series(0, v_months - 1) as m;
    end if;
  end loop;
  insert into app.income_one_off (person_id, received_on, amount_cents, description,
                                  idempotency_key)
  select v_person, least((v_first + make_interval(months => m))::date + 14, current_date),
         20000 + m, 'Avulsa ' || m, gen_random_uuid()::text
  from generate_series(0, v_months - 1) as m;
  with sources as (
    insert into app.income_source (person_id, name, start_month)
    select p, 'Salário', v_first from unnest(v_people) as p
    returning id
  )
  insert into app.income_source_amount (source_id, from_month, amount_cents)
  select id, v_first, 300000 from sources;

  -- Her starting wealth, informed in the first month (the trigger refuses to move the start).
  delete from app.starting_wealth where person_id = v_person;
  insert into app.starting_wealth (person_id, amount_cents, start_month)
  values (v_person, 5000000, v_first);

  -- The background: other people's organizers, so the plans are chosen against large tables.
  with people as (
    insert into auth.users (id, aud, role, email, created_at, updated_at)
    select gen_random_uuid(), 'authenticated', 'authenticated',
           v_tag || '-fundo-' || g || '@teste.local', now(), now()
    from generate_series(1, v_background) as g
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
    select m.organizer_id, 'expense', 10000, c.id, 10, v_first_month, v_first_month, m.id,
           'split'
    from memberships m join categories c on c.organizer_id = m.organizer_id,
         generate_series(1, 2)
    returning id
  ),
  purchases as (
    insert into app.installment_purchase (organizer_id, total_amount_cents, installment_count,
                                          card_id, purchased_on, first_installment_month,
                                          category_id, author_membership_id, closing_day_used,
                                          idempotency_key, ownership)
    select m.organizer_id, 120000, 12, k.id, v_first + 1, v_first_month, c.id, m.id, 5,
           gen_random_uuid(), 'split'
    from memberships m
    join categories c on c.organizer_id = m.organizer_id
    join cards k on k.person_id = m.person_id
    returning id
  )
  insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                               author_membership_id, idempotency_key, ownership)
  select m.organizer_id, 'expense', 1000 + g, c.id, v_first + (g * 53 % v_span), m.id,
         gen_random_uuid(), 'split'
  from memberships m join categories c on c.organizer_id = m.organizer_id,
       generate_series(1, 20) as g;
end
$$;
