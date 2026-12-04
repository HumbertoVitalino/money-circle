-- U4 ledger security migration (hand-written). Sources: construction/u4-ledger/nfr-design/
-- security-design.md ("Regras de acesso diretas", "Caminhos restritos"), reliability-design.md,
-- scalability-design.md and the adjustments 1, 2 and 5 of the code generation plan.
--
-- * Row Level Security enabled and forced on recurring_series, installment_purchase and card
--   (NFR3.17, NFR3.18).
-- * The direct access rules: policies and column privileges, including deleting by an active
--   member in transaction, recurring_series and installment_purchase, and no direct delete in
--   card (FR6.4, BR16.3).
-- * The category foreign keys of recurring_series and installment_purchase become deferrable,
--   and app.delete_organizer_categories (U2) defers all three (plan adjustment 2).
-- * The restricted paths app.* (SECURITY DEFINER, empty search_path, executable by
--   `authenticated` only): each one checks the caller by itself, because its owner (the
--   migration role) bypasses Row Level Security, like app.is_active_member. They copy the author
--   of the series or of the purchase, never one given by the caller, and a refusal raises an
--   error that rolls the caller's transaction back (NFR3.20–NFR3.22).

-- ---------------------------------------------------------------------------------------
-- Row Level Security (NFR3.17, NFR3.18)
-- ---------------------------------------------------------------------------------------
alter table app.recurring_series enable row level security;
alter table app.recurring_series force row level security;
alter table app.installment_purchase enable row level security;
alter table app.installment_purchase force row level security;
alter table app.card enable row level security;
alter table app.card force row level security;

-- ---------------------------------------------------------------------------------------
-- Category foreign keys: checked immediately, unless the OrganizerDeleted cleanup defers them
-- ---------------------------------------------------------------------------------------
alter table app.recurring_series
  alter constraint recurring_series_category_same_organizer_fk deferrable initially immediate;
alter table app.installment_purchase
  alter constraint installment_purchase_category_same_organizer_fk deferrable initially immediate;

-- ---------------------------------------------------------------------------------------
-- transaction: active members change and delete (BR14.5, BR14.6, FR6.4)
-- ---------------------------------------------------------------------------------------
-- A row barred by `using` is not changed and raises no error: the repository reads "zero rows"
-- as NOT_FOUND. Type, organizer, author and the links to series and purchase never change.
create policy transaction_update on app.transaction
  for update to authenticated
  using (app.is_active_member(organizer_id))
  with check (app.is_active_member(organizer_id));
create policy transaction_delete on app.transaction
  for delete to authenticated
  using (app.is_active_member(organizer_id));

grant update (amount_cents, category_id, occurred_on, description) on app.transaction to authenticated;
grant delete on app.transaction to authenticated;

-- ---------------------------------------------------------------------------------------
-- recurring_series (BR15.x, BR18.3)
-- ---------------------------------------------------------------------------------------
create policy recurring_series_select on app.recurring_series
  for select to authenticated
  using (app.is_active_member(organizer_id));
-- The author is the caller's own active membership, as for a transaction (U1).
create policy recurring_series_insert on app.recurring_series
  for insert to authenticated
  with check (
    app.is_active_member(organizer_id)
    and exists (
      select 1
      from app.membership m
      where m.id = recurring_series.author_membership_id
        and m.organizer_id = recurring_series.organizer_id
        and m.person_id = (select auth.uid())
        and m.status = 'active'
    )
  );
create policy recurring_series_update on app.recurring_series
  for update to authenticated
  using (app.is_active_member(organizer_id))
  with check (app.is_active_member(organizer_id));
create policy recurring_series_delete on app.recurring_series
  for delete to authenticated
  using (app.is_active_member(organizer_id));

revoke all on app.recurring_series from public, anon, authenticated, service_role;
grant select, insert, delete on app.recurring_series to authenticated;
-- `day_of_month` follows the edited date of "este e os próximos" (BR15.4, see the stage diary).
-- `last_materialized_month` is written only by app.ensure_series_month.
grant update (amount_cents, category_id, description, day_of_month, end_month)
  on app.recurring_series to authenticated;

-- ---------------------------------------------------------------------------------------
-- card: only its owner (BR16.2, NFR3.18); archived, never deleted directly (BR16.3)
-- ---------------------------------------------------------------------------------------
create policy card_select on app.card
  for select to authenticated
  using (person_id = (select auth.uid()));
create policy card_insert on app.card
  for insert to authenticated
  with check (person_id = (select auth.uid()));
create policy card_update on app.card
  for update to authenticated
  using (person_id = (select auth.uid()))
  with check (person_id = (select auth.uid()));

revoke all on app.card from public, anon, authenticated, service_role;
grant select, insert on app.card to authenticated;
grant update (name, closing_day, archived_at) on app.card to authenticated;

-- ---------------------------------------------------------------------------------------
-- installment_purchase (BR17.x, BR18.3)
-- ---------------------------------------------------------------------------------------
create policy installment_purchase_select on app.installment_purchase
  for select to authenticated
  using (app.is_active_member(organizer_id));
-- The author is the caller's own active membership, and the card an active card of her own,
-- whose closing day is the one kept in the purchase (BR17.1, BR17.2).
create policy installment_purchase_insert on app.installment_purchase
  for insert to authenticated
  with check (
    app.is_active_member(organizer_id)
    and exists (
      select 1
      from app.membership m
      where m.id = installment_purchase.author_membership_id
        and m.organizer_id = installment_purchase.organizer_id
        and m.person_id = (select auth.uid())
        and m.status = 'active'
    )
    and exists (
      select 1
      from app.card c
      where c.id = installment_purchase.card_id
        and c.person_id = (select auth.uid())
        and c.archived_at is null
        and c.closing_day = installment_purchase.closing_day_used
    )
  );
create policy installment_purchase_update on app.installment_purchase
  for update to authenticated
  using (app.is_active_member(organizer_id))
  with check (app.is_active_member(organizer_id));
create policy installment_purchase_delete on app.installment_purchase
  for delete to authenticated
  using (app.is_active_member(organizer_id));

revoke all on app.installment_purchase from public, anon, authenticated, service_role;
grant select, insert, delete on app.installment_purchase to authenticated;
grant update (total_amount_cents, installment_count, purchased_on, first_installment_month,
              category_id, description, card_id, closing_day_used)
  on app.installment_purchase to authenticated;

-- BR17.6, security-design.md: `card_id` and `closing_day_used` change only when the new card is
-- the caller's own and the kept closing day becomes the new card's. The card's emptying by the
-- account deletion of its owner (ON DELETE SET NULL, BR18.2) passes only with the account
-- deletion mark of that transaction. SECURITY INVOKER: the card is read under the caller's own
-- Row Level Security, so another person's card is never found.
create or replace function app.check_purchase_card_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.card_id is not distinct from old.card_id
     and new.closing_day_used = old.closing_day_used then
    return new;
  end if;
  if new.card_id is null
     and new.closing_day_used = old.closing_day_used
     and coalesce(current_setting('app.account_deleting', true), '') = 'on' then
    return new;
  end if;
  if new.card_id is null or not exists (
    select 1
    from app.card c
    where c.id = new.card_id
      and c.person_id = (select auth.uid())
      and c.closing_day = new.closing_day_used
  ) then
    raise exception 'installment_purchase: only the owner of the new card changes it'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function app.check_purchase_card_change() from public, anon, authenticated, service_role;

create trigger installment_purchase_card_change
  before update of card_id, closing_day_used on app.installment_purchase
  for each row execute function app.check_purchase_card_change();

-- ---------------------------------------------------------------------------------------
-- Restricted paths (security-design.md, "Caminhos restritos")
-- ---------------------------------------------------------------------------------------

-- BR15.2, BR15.6, BR15.9, NFR1.13, NFR9.17, NFR10.10: writes, in one statement, every missing
-- occurrence of the organizer's series up to `p_month`, from the month after the last written
-- one, never before the start, never from the end on, and never more than 12 months after the
-- current month of São Paulo. The day is the series' day, or the last day of shorter months.
-- Each occurrence copies the series, including its author. The series behind the month are
-- locked first: a second request at the same time waits, then finds nothing behind; the unique
-- (series, month) is the last barrier. Answers how many occurrences were written.
create or replace function app.ensure_series_month(p_organizer_id uuid, p_month text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_limit text := to_char(v_today + interval '12 months', 'YYYY-MM');
  v_target timestamp;
  v_count integer;
begin
  if (select auth.uid()) is null or not app.is_active_member(p_organizer_id) then
    raise exception 'ensure_series_month: the caller is not an active member'
      using errcode = '42501';
  end if;
  if p_month is null or p_month !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    raise exception 'ensure_series_month: invalid month' using errcode = '22023';
  end if;
  if p_month > v_limit then
    return 0;
  end if;
  v_target := to_date(p_month || '-01', 'YYYY-MM-DD')::timestamp;

  perform 1
  from app.recurring_series s
  where s.organizer_id = p_organizer_id
    and s.last_materialized_month < p_month
  order by s.id
  for update;

  insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                               description, author_membership_id, idempotency_key,
                               recurring_series_id, occurrence_month)
  select s.organizer_id,
         s.kind,
         s.amount_cents,
         s.category_id,
         make_date(
           extract(year from m.month_start)::integer,
           extract(month from m.month_start)::integer,
           least(s.day_of_month,
                 extract(day from (m.month_start + interval '1 month' - interval '1 day'))::integer)
         ),
         s.description,
         s.author_membership_id,
         null,
         s.id,
         to_char(m.month_start, 'YYYY-MM')
  from app.recurring_series s
  cross join lateral generate_series(
    to_date(s.last_materialized_month || '-01', 'YYYY-MM-DD') + interval '1 month',
    least(
      v_target,
      coalesce(to_date(s.end_month || '-01', 'YYYY-MM-DD') - interval '1 month', v_target)
    ),
    interval '1 month'
  ) as m(month_start)
  where s.organizer_id = p_organizer_id
    and s.last_materialized_month < p_month
    and to_char(m.month_start, 'YYYY-MM') >= s.start_month
  on conflict do nothing;
  get diagnostics v_count = row_count;

  update app.recurring_series s
     set last_materialized_month = p_month
   where s.organizer_id = p_organizer_id
     and s.last_materialized_month < p_month;

  return v_count;
end;
$$;

-- BR17.2, BR17.3, BR17.6, BR15.9, NFR5.2: deletes and writes again the 2 to 24 installments of a
-- purchase, with the purchase's author and the dates and amounts computed here from the
-- purchase's columns, in integers only. The first installment is in the month of the purchase
-- when its day is up to the effective closing day of that month (the closing day or the month's
-- last day), otherwise in the next month; each one falls on the purchase day of its month, or
-- the last day of shorter months. Each installment is the total divided by the count, rounded
-- down to the cent; the last one takes the difference. Answers how many were written.
create or replace function app.write_installments(p_purchase_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_purchase app.installment_purchase%rowtype;
  v_day integer;
  v_closing integer;
  v_first date;
  v_base integer;
  v_count integer;
begin
  if (select auth.uid()) is null then
    raise exception 'write_installments: no caller' using errcode = '42501';
  end if;
  select * into v_purchase
  from app.installment_purchase p
  where p.id = p_purchase_id
  for update;
  if not found or not app.is_active_member(v_purchase.organizer_id) then
    raise exception 'write_installments: the caller is not an active member of the purchase'
      using errcode = '42501';
  end if;

  v_day := extract(day from v_purchase.purchased_on)::integer;
  v_closing := least(
    v_purchase.closing_day_used,
    extract(day from (date_trunc('month', v_purchase.purchased_on) + interval '1 month'
                      - interval '1 day'))::integer
  );
  v_first := date_trunc('month', v_purchase.purchased_on)::date;
  if v_day > v_closing then
    v_first := (v_first + interval '1 month')::date;
  end if;
  v_base := v_purchase.total_amount_cents / v_purchase.installment_count;

  update app.installment_purchase p
     set first_installment_month = to_char(v_first, 'YYYY-MM')
   where p.id = v_purchase.id
     and p.first_installment_month <> to_char(v_first, 'YYYY-MM');

  delete from app.transaction t where t.installment_purchase_id = v_purchase.id;

  insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                               description, author_membership_id, idempotency_key,
                               installment_purchase_id, installment_number)
  select v_purchase.organizer_id,
         'expense',
         case
           when n.i = v_purchase.installment_count
             then v_purchase.total_amount_cents - v_base * (v_purchase.installment_count - 1)
           else v_base
         end,
         v_purchase.category_id,
         make_date(
           extract(year from x.month_start)::integer,
           extract(month from x.month_start)::integer,
           least(v_day,
                 extract(day from (x.month_start + interval '1 month' - interval '1 day'))::integer)
         ),
         v_purchase.description,
         v_purchase.author_membership_id,
         null,
         v_purchase.id,
         n.i
  from generate_series(1, v_purchase.installment_count) as n(i)
  cross join lateral (
    select v_first::timestamp + make_interval(months => n.i - 1) as month_start
  ) as x;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- BR18.1, NFR3.21, NFR9.21: the Ledger reaction to OrganizerDeleted, only for the active owner
-- (Categories ran before it, deferring the category keys). Deletes the transactions, the series
-- and the purchases of the organizer; repeating it finds nothing.
create or replace function app.delete_organizer_ledger(p_organizer_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from app.membership m
    where m.organizer_id = p_organizer_id
      and m.person_id = (select auth.uid())
      and m.role = 'owner'
      and m.status = 'active'
  ) then
    raise exception 'delete_organizer_ledger: the caller is not an active owner'
      using errcode = '42501';
  end if;

  delete from app.transaction t where t.organizer_id = p_organizer_id;
  delete from app.recurring_series s where s.organizer_id = p_organizer_id;
  delete from app.installment_purchase p where p.organizer_id = p_organizer_id;
end;
$$;

-- BR18.2, NFR3.22, NFR9.21: on account deletion, the caller's own cards. Only inside the reaction
-- to AccountDeleted, which sets `app.account_deleting` for its own transaction (U3, plan
-- adjustment 1). ON DELETE SET NULL empties only `card_id` in the purchases that used them, in
-- any organizer. Answers how many cards were deleted.
create or replace function app.delete_my_cards_on_account_deletion()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := (select auth.uid());
  v_count integer;
begin
  if coalesce(current_setting('app.account_deleting', true), '') <> 'on' then
    raise exception 'delete_my_cards_on_account_deletion: not deleting an account'
      using errcode = '42501';
  end if;
  if v_person is null then
    raise exception 'delete_my_cards_on_account_deletion: no caller' using errcode = '42501';
  end if;
  delete from app.card c where c.person_id = v_person;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- U2's cleanup, recreated (plan adjustment 2): Categories deletes the categories before the
-- Ledger subscriber deletes the transactions, series and purchases, so the three category keys
-- are deferred until the end of the caller's transaction; anything left over fails the commit.
create or replace function app.delete_organizer_categories(p_organizer_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from app.membership m
    where m.organizer_id = p_organizer_id
      and m.person_id = (select auth.uid())
      and m.role = 'owner'
      and m.status = 'active'
  ) then
    raise exception 'delete_organizer_categories: the caller is not an active owner'
      using errcode = '42501';
  end if;

  set constraints app.transaction_category_same_organizer_fk,
                  app.recurring_series_category_same_organizer_fk,
                  app.installment_purchase_category_same_organizer_fk deferred;

  delete from app.category c where c.organizer_id = p_organizer_id;
end;
$$;

revoke all on function app.ensure_series_month(uuid, text) from public, anon, service_role;
revoke all on function app.write_installments(uuid) from public, anon, service_role;
revoke all on function app.delete_organizer_ledger(uuid) from public, anon, service_role;
revoke all on function app.delete_my_cards_on_account_deletion() from public, anon, service_role;
revoke all on function app.delete_organizer_categories(uuid) from public, anon, service_role;

grant execute on function app.ensure_series_month(uuid, text) to authenticated;
grant execute on function app.write_installments(uuid) to authenticated;
grant execute on function app.delete_organizer_ledger(uuid) to authenticated;
grant execute on function app.delete_my_cards_on_account_deletion() to authenticated;
grant execute on function app.delete_organizer_categories(uuid) to authenticated;
