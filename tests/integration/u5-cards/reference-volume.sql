-- Intent 261206, U5: the reference volume of Q1 of U5 (performance-requirements.md; NFR1.47 to
-- NFR1.56), on top of the volume of U4 (u4-balance/reference-volume.sql, loaded first with the
-- same tag), for the performance and plan tests and for the Lighthouse of the invoice in
-- `npm run verify` (scripts/lighthouse-dashboard.mjs). Run by the migration owner in one
-- transaction, with `app.installments_write` on (NFR2.34 (2)), after the caller set these
-- transaction-local settings:
--   reference.person_id        the measured person of U4 ("Rafa"), owner of the reference card;
--   reference.tag              the tag of the U4 volume: "Membro 1" of it is the guest ("Ana");
--   reference.month            the current month, "YYYY-MM";
--   reference.months           how many months of invoices, the current one included (36);
--   reference.card_purchases   the purchases of each invoice month of the reference card (300);
--   reference.background_purchases
--                              the purchases of each month on each background card (50).
-- What it writes:
--   - "Ana"'s Pessoal (U4 gives the other members none) with one category;
--   - "Cartão (referência)" of Rafa, closing day 25, with an active share to Ana;
--   - in each of the months, card_purchases purchases on it spread over the three shared
--     organizers of U4 and the two Pessoais, 10% of them in installments (purchases of 3
--     installments), the rest without; in the shared ones, Dividida, "Só minha" and "Só de Ana";
--   - 5 payments by Rafa and 5 transfers by Ana in each invoice;
--   - on each of the 1.000 background cards of U4 (closing day 5), background_purchases purchases
--     a month in its owner's organizer.
-- The purchases go through the card trigger (app.transaction_card_guard), which writes their
-- invoice and counting months; the shared ones through the restricted path of the ownership guard
-- (app.ledger_confirmation_write), so the states stay as generated.
do $$
declare
  v_person uuid := current_setting('reference.person_id')::uuid;
  v_tag text := current_setting('reference.tag');
  v_month text := current_setting('reference.month');
  v_months int := current_setting('reference.months')::int;
  v_purchases int := current_setting('reference.card_purchases')::int;
  v_background int := current_setting('reference.background_purchases')::int;
  v_current date := to_date(v_month || '-01', 'YYYY-MM-DD');
  v_first date := (to_date(v_month || '-01', 'YYYY-MM-DD')
                   - make_interval(months => v_months - 1))::date;
  v_guest uuid;
  v_card uuid;
  v_ana_pessoal uuid;
  v_ana_membership uuid;
  v_ana_category uuid;
  v_rafa_pessoal uuid;
  v_rafa_membership uuid;
  v_rafa_category uuid;
  v_casas uuid[];
  v_rafa_in uuid[];
  v_ana_in uuid[];
  v_casa_categories uuid[];
  v_singles int := v_purchases - (v_purchases / 10) * 3;
  v_installments int := v_purchases / 10;
begin
  perform set_config('app.ledger_confirmation_write', 'on', true);

  select person_id into v_guest from app.user_profile
  where email = v_tag || '-membro-1@teste.local';
  if v_guest is null then
    raise exception 'the U4 volume of reference.tag is not loaded';
  end if;

  -- Ana's Pessoal, as the activation writes it.
  insert into app.organizer (name, kind, personal_owner_id, created_at)
  values ('Pessoal', 'personal', v_guest, v_first) returning id into v_ana_pessoal;
  insert into app.membership (organizer_id, person_id, role, status)
  values (v_ana_pessoal, v_guest, 'owner', 'active') returning id into v_ana_membership;
  insert into app.category (organizer_id, name, kind, is_default, sort_order)
  values (v_ana_pessoal, 'Moradia', 'expense', true, 0) returning id into v_ana_category;

  select o.id into v_rafa_pessoal from app.organizer o where o.personal_owner_id = v_person;
  select m.id into v_rafa_membership from app.membership m
  where m.organizer_id = v_rafa_pessoal and m.person_id = v_person and m.status = 'active';
  select c.id into v_rafa_category from app.category c
  where c.organizer_id = v_rafa_pessoal and c.kind = 'expense'
  order by c.sort_order limit 1;

  select array_agg(o.id order by o.name) into v_casas
  from app.organizer o
  join app.membership m on m.organizer_id = o.id and m.person_id = v_person and m.status = 'active'
  where o.kind = 'shared' and o.name like 'Casa Referência %';
  select array_agg(m.id order by o.name) into v_rafa_in
  from app.membership m join app.organizer o on o.id = m.organizer_id
  where o.id = any(v_casas) and m.person_id = v_person and m.status = 'active';
  select array_agg(m.id order by o.name) into v_ana_in
  from app.membership m join app.organizer o on o.id = m.organizer_id
  where o.id = any(v_casas) and m.person_id = v_guest and m.status = 'active';
  select array_agg(c.id order by o.name) into v_casa_categories
  from app.organizer o
  join lateral (
    select c.id from app.category c
    where c.organizer_id = o.id and c.kind = 'expense' order by c.sort_order limit 1
  ) c on true
  where o.id = any(v_casas);

  insert into app.card (person_id, name, closing_day)
  values (v_person, 'Cartão (referência)', 25) returning id into v_card;
  insert into app.card_share (card_id, owner_person_id, guest_person_id, status, answered_at)
  values (v_card, v_person, v_guest, 'active', now());

  -- The purchases without installments: days 1 to 25 of each month, so each one is in the
  -- invoice of its own month (closing day 25); never after today.
  insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                               author_membership_id, idempotency_key, ownership,
                               owner_membership_id, confirmation_status,
                               confirmation_answered_at, card_id)
  select case k when 0 then v_casas[1] when 1 then v_casas[2] when 2 then v_casas[3]
              when 3 then v_rafa_pessoal else v_ana_pessoal end,
         'expense', 100 + (g * 7919 % 40000),
         case k when 0 then v_casa_categories[1] when 1 then v_casa_categories[2]
                when 2 then v_casa_categories[3] when 3 then v_rafa_category
                else v_ana_category end,
         least((v_first + make_interval(months => m))::date + (g % 25), current_date),
         case when k < 3 and g % 2 = 0 then v_ana_in[k + 1]
              when k < 3 then v_rafa_in[k + 1]
              when k = 3 then v_rafa_membership
              else v_ana_membership end,
         gen_random_uuid(),
         case when k >= 3 then null
              when g % 3 = 0 then 'author'
              when g % 3 = 1 and g % 2 = 1 then 'member'
              else 'split' end,
         case when k < 3 and g % 3 = 1 and g % 2 = 1 then v_ana_in[k + 1] end,
         case when k < 3 and g % 3 = 1 and g % 2 = 1 then 'confirmed' end,
         case when k < 3 and g % 3 = 1 and g % 2 = 1 then now() end,
         v_card
  from generate_series(0, v_months - 1) as m,
       generate_series(1, v_singles) as g,
       lateral (select g % 5 as k) as pick;

  -- The purchases in installments: 3 installments each, made in each month, in the shared ones.
  with purchases as (
    insert into app.installment_purchase (organizer_id, total_amount_cents, installment_count,
                                          card_id, purchased_on, first_installment_month,
                                          category_id, author_membership_id, closing_day_used,
                                          idempotency_key, ownership)
    select v_casas[1 + g % 3], 30000, 3, v_card,
           least((v_first + make_interval(months => m))::date + (g % 25), current_date),
           to_char(v_first + make_interval(months => m), 'YYYY-MM'),
           v_casa_categories[1 + g % 3], v_rafa_in[1 + g % 3], 25, gen_random_uuid(), 'split'
    from generate_series(0, v_months - 1) as m, generate_series(1, v_installments) as g
    returning id, organizer_id, purchased_on, category_id, author_membership_id
  )
  insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                               author_membership_id, installment_purchase_id,
                               installment_number, ownership)
  select p.organizer_id, 'expense', 10000, p.category_id,
         (date_trunc('month', p.purchased_on) + make_interval(months => n - 1))::date + 4,
         p.author_membership_id, p.id, n, 'split'
  from purchases p, generate_series(1, 3) as n;

  -- 5 payments by Rafa and 5 transfers by Ana in each invoice.
  insert into app.invoice_payment (card_id, invoice_month, amount_cents, paid_on,
                                   recorded_by_person_id, idempotency_key)
  select v_card, to_char(v_first + make_interval(months => m), 'YYYY-MM'), 10000 + k,
         least((v_first + make_interval(months => m))::date + k, current_date), v_person,
         gen_random_uuid()
  from generate_series(0, v_months - 1) as m, generate_series(1, 5) as k;
  insert into app.invoice_transfer (card_id, invoice_month, guest_person_id, amount_cents,
                                    transferred_on, recorded_by_person_id, idempotency_key)
  select v_card, to_char(v_first + make_interval(months => m), 'YYYY-MM'), v_guest, 2000 + k,
         least((v_first + make_interval(months => m))::date + k, current_date), v_guest,
         gen_random_uuid()
  from generate_series(0, v_months - 1) as m, generate_series(1, 5) as k;

  -- The background: the purchases of the 1.000 cards of U4, in their owners' organizers.
  insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                               author_membership_id, idempotency_key, ownership, card_id)
  select m.organizer_id, 'expense', 500 + g, c.id,
         least((v_first + make_interval(months => s))::date + (g % 28), current_date),
         m.id, gen_random_uuid(), 'split', k.id
  from app.user_profile p
  join app.membership m on m.person_id = p.person_id and m.status = 'active'
  join app.category c on c.organizer_id = m.organizer_id
  join app.card k on k.person_id = p.person_id,
       generate_series(0, v_months - 1) as s,
       generate_series(1, v_background) as g
  where p.email like v_tag || '-fundo-%';
end
$$;
