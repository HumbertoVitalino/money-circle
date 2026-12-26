-- U6 income split security migration (hand-written). Sources: construction/u6-income-split/
-- nfr-design/security-design.md ("Esquema", "Regras de acesso diretas", "Caminhos restritos",
-- "Congelamento e repetição"), reliability-design.md, scalability-design.md and the adjustments
-- 1–3 of the code generation plan.
--
-- * Row Level Security enabled and forced on monthly_income, income_sharing_settings,
--   split_snapshot and split_snapshot_share, with their policies and column privileges (NFR3.27).
--   Each person reads only her own incomes (NFR3.26); the snapshots are read by the active
--   members and never written directly.
-- * split_mode joins the columns members may change in transaction, recurring_series and
--   installment_purchase, and the expenses of shared organizers written before U6 become `split`
--   (BR20.7). app.ensure_series_month and app.write_installments copy it (AC2.9.3).
-- * A month that already has a frozen split refuses any income written or changed in it, also an
--   update that waited for the freeze's lock and was re-evaluated (plan adjustment 3, NFR9.28).
-- * private.split_expense_total: the split expenses of each month, executable by no client role;
--   only app.month_split and app.freeze_split_on_exit, of the same owner, call it (adjustment 1).
-- * The restricted paths app.* (SECURITY DEFINER, empty search_path, executable by
--   `authenticated` only) check the caller by themselves, because their owner (the migration
--   role) bypasses Row Level Security. A refusal raises an error that rolls the caller's
--   transaction back. None of them ever returns an income that its member chose to hide
--   (ADR-005, BR20.12, NFR3.28, NFR7.13).

-- ---------------------------------------------------------------------------------------
-- Row Level Security (NFR3.27)
-- ---------------------------------------------------------------------------------------
alter table app.monthly_income enable row level security;
alter table app.monthly_income force row level security;
alter table app.income_sharing_settings enable row level security;
alter table app.income_sharing_settings force row level security;
alter table app.split_snapshot enable row level security;
alter table app.split_snapshot force row level security;
alter table app.split_snapshot_share enable row level security;
alter table app.split_snapshot_share force row level security;

-- ---------------------------------------------------------------------------------------
-- monthly_income: only the person's own active membership (BR20.3, NFR3.26, NFR7.15)
-- ---------------------------------------------------------------------------------------
create policy monthly_income_select on app.monthly_income
  for select to authenticated
  using (
    exists (
      select 1
      from app.membership m
      where m.id = monthly_income.membership_id
        and m.person_id = (select auth.uid())
        and m.status = 'active'
    )
  );

-- The own active membership of the same organizer, with the consent recorded (BR20.6), in a
-- month up to the current one of São Paulo (BR20.3).
create policy monthly_income_insert on app.monthly_income
  for insert to authenticated
  with check (
    exists (
      select 1
      from app.membership m
      where m.id = monthly_income.membership_id
        and m.organizer_id = monthly_income.organizer_id
        and m.person_id = (select auth.uid())
        and m.status = 'active'
    )
    and exists (
      select 1
      from app.income_sharing_settings s
      where s.membership_id = monthly_income.membership_id
    )
    and month <= to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM')
  );

create policy monthly_income_update on app.monthly_income
  for update to authenticated
  using (
    exists (
      select 1
      from app.membership m
      where m.id = monthly_income.membership_id
        and m.person_id = (select auth.uid())
        and m.status = 'active'
    )
  )
  with check (
    exists (
      select 1
      from app.membership m
      where m.id = monthly_income.membership_id
        and m.person_id = (select auth.uid())
        and m.status = 'active'
    )
  );

create policy monthly_income_delete on app.monthly_income
  for delete to authenticated
  using (
    exists (
      select 1
      from app.membership m
      where m.id = monthly_income.membership_id
        and m.person_id = (select auth.uid())
        and m.status = 'active'
    )
  );

revoke all on app.monthly_income from public, anon, authenticated, service_role;
grant select, delete on app.monthly_income to authenticated;
-- `reported_at` breaks the ties of the leftover cents (BR20.8): only its default is written.
grant insert (organizer_id, membership_id, month, amount_cents) on app.monthly_income to authenticated;
grant update (amount_cents, updated_at) on app.monthly_income to authenticated;

-- ---------------------------------------------------------------------------------------
-- income_sharing_settings: only the person's own; deleted only by the consent withdrawal
-- ---------------------------------------------------------------------------------------
create policy income_sharing_settings_select on app.income_sharing_settings
  for select to authenticated
  using (
    exists (
      select 1
      from app.membership m
      where m.id = income_sharing_settings.membership_id
        and m.person_id = (select auth.uid())
        and m.status = 'active'
    )
  );

create policy income_sharing_settings_insert on app.income_sharing_settings
  for insert to authenticated
  with check (
    exists (
      select 1
      from app.membership m
      where m.id = income_sharing_settings.membership_id
        and m.organizer_id = income_sharing_settings.organizer_id
        and m.person_id = (select auth.uid())
        and m.status = 'active'
    )
  );

create policy income_sharing_settings_update on app.income_sharing_settings
  for update to authenticated
  using (
    exists (
      select 1
      from app.membership m
      where m.id = income_sharing_settings.membership_id
        and m.person_id = (select auth.uid())
        and m.status = 'active'
    )
  )
  with check (
    exists (
      select 1
      from app.membership m
      where m.id = income_sharing_settings.membership_id
        and m.person_id = (select auth.uid())
        and m.status = 'active'
    )
  );

revoke all on app.income_sharing_settings from public, anon, authenticated, service_role;
grant select on app.income_sharing_settings to authenticated;
-- `consent_accepted_at` is the moment the consent was given (Q3): only its default is written.
grant insert (membership_id, organizer_id, visibility) on app.income_sharing_settings to authenticated;
grant update (visibility) on app.income_sharing_settings to authenticated;

-- ---------------------------------------------------------------------------------------
-- split_snapshot and split_snapshot_share: read by active members, never written directly
-- ---------------------------------------------------------------------------------------
create policy split_snapshot_select on app.split_snapshot
  for select to authenticated
  using (app.is_active_member(organizer_id));

create policy split_snapshot_share_select on app.split_snapshot_share
  for select to authenticated
  using (
    exists (
      select 1
      from app.split_snapshot s
      where s.id = split_snapshot_share.snapshot_id
        and app.is_active_member(s.organizer_id)
    )
  );

revoke all on app.split_snapshot from public, anon, authenticated, service_role;
revoke all on app.split_snapshot_share from public, anon, authenticated, service_role;
grant select on app.split_snapshot to authenticated;
grant select on app.split_snapshot_share to authenticated;

-- ---------------------------------------------------------------------------------------
-- split_mode (BR20.7): changed under the U4 rules of each table, and filled in the past
-- ---------------------------------------------------------------------------------------
grant update (split_mode) on app.transaction to authenticated;
grant update (split_mode) on app.recurring_series to authenticated;
grant update (split_mode) on app.installment_purchase to authenticated;

-- The expenses of shared organizers written before U6 are split by default (functional-spec,
-- "Pontos para o NFR Design" 3).
update app.transaction t
   set split_mode = 'split'
  from app.organizer o
 where o.id = t.organizer_id
   and o.kind = 'shared'
   and t.kind = 'expense'
   and t.split_mode is null;

update app.recurring_series s
   set split_mode = 'split'
  from app.organizer o
 where o.id = s.organizer_id
   and o.kind = 'shared'
   and s.kind = 'expense'
   and s.split_mode is null;

update app.installment_purchase p
   set split_mode = 'split'
  from app.organizer o
 where o.id = p.organizer_id
   and o.kind = 'shared'
   and p.split_mode is null;

-- U4's app.ensure_series_month, recreated: each occurrence also copies the series' split mark
-- (BR15.1, BR20.7, AC2.9.3). Everything else is as in u4_ledger_security.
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
                               recurring_series_id, occurrence_month, split_mode)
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
         to_char(m.month_start, 'YYYY-MM'),
         s.split_mode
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

-- U4's app.write_installments, recreated: each installment also copies the purchase's split
-- mark (BR17.6, BR20.7). Everything else is as in u4_ledger_security.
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
                               installment_purchase_id, installment_number, split_mode)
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
         n.i,
         v_purchase.split_mode
  from generate_series(1, v_purchase.installment_count) as n(i)
  cross join lateral (
    select v_first::timestamp + make_interval(months => n.i - 1) as month_start
  ) as x;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------------------
-- A frozen month refuses incomes (plan adjustment 3, BR20.9, BR20.11, NFR9.28)
-- ---------------------------------------------------------------------------------------
-- `for update` in the freeze does not lock inserts: this trigger refuses the write when the
-- organizer already has the month frozen. Each statement of the function takes a fresh snapshot,
-- so an update that waited for the freeze's lock sees the committed snapshot and is refused.
create or replace function app.refuse_income_in_frozen_month()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from app.split_snapshot s
    where s.organizer_id = new.organizer_id
      and s.month = new.month
  ) then
    raise exception 'monthly_income: the month is frozen' using errcode = '55000';
  end if;
  return new;
end;
$$;

revoke all on function app.refuse_income_in_frozen_month() from public, anon, authenticated, service_role;

create trigger monthly_income_frozen_month
  before insert or update on app.monthly_income
  for each row execute function app.refuse_income_in_frozen_month();

-- ---------------------------------------------------------------------------------------
-- private.split_expense_total (plan adjustment 1)
-- ---------------------------------------------------------------------------------------
-- The sum of the expenses marked "split" of each month asked, through
-- transaction_organizer_list_idx (NFR1.21, NFR10.14). It receives only the organizer and the
-- months and checks no caller: no client role may execute it. Only app.month_split and
-- app.freeze_split_on_exit, which check their callers and share its owner, call it.
create or replace function private.split_expense_total(p_organizer_id uuid, p_months text[])
returns table (month text, total_cents bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select w.month,
         coalesce(sum(t.amount_cents), 0)::bigint
  from unnest(p_months) as w(month)
  left join app.transaction t
    on t.organizer_id = p_organizer_id
   and t.occurred_on >= to_date(w.month || '-01', 'YYYY-MM-DD')
   and t.occurred_on < (to_date(w.month || '-01', 'YYYY-MM-DD') + interval '1 month')::date
   and t.kind = 'expense'
   and t.split_mode = 'split'
  group by w.month;
$$;

revoke all on function private.split_expense_total(uuid, text[]) from public, anon, authenticated, service_role, app_server;

-- ---------------------------------------------------------------------------------------
-- Restricted paths (security-design.md, "Caminhos restritos")
-- ---------------------------------------------------------------------------------------

-- F2, BR20.2, BR20.8, BR20.10, BR20.12, NFR3.28: the split of a month for an active member. A
-- frozen month answers its stored shares (BR20.9). Otherwise the members are today's active
-- members (BR20.2), each with "reported" or not; the proportions (hundredths of a percentage
-- point) only when every member reported, the shares only when the split total is above zero,
-- and the income value only of the members who chose to show it (`amount`). The shares are
-- floor(total × income ÷ sum) in exact integers; the leftover cents go one by one from the
-- largest income, ties to the earliest reported (the same rule as splitProportionally of the
-- SharedKernel). The incomes of the others are read only here, and never returned when hidden.
create or replace function app.month_split(p_organizer_id uuid, p_month text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_snapshot app.split_snapshot%rowtype;
  v_total bigint;
  v_missing integer;
  v_status text;
begin
  if (select auth.uid()) is null or not app.is_active_member(p_organizer_id) then
    raise exception 'month_split: the caller is not an active member' using errcode = '42501';
  end if;
  if p_month is null or p_month !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    raise exception 'month_split: invalid month' using errcode = '22023';
  end if;

  select * into v_snapshot
  from app.split_snapshot s
  where s.organizer_id = p_organizer_id and s.month = p_month;
  if found then
    return jsonb_build_object(
      'status', 'frozen',
      'month', p_month,
      'splitTotalCents', v_snapshot.split_total_cents,
      'frozenAt', v_snapshot.frozen_at,
      'reason', v_snapshot.reason,
      'reasonMembershipId', v_snapshot.reason_membership_id,
      'members', coalesce((
        select jsonb_agg(
                 jsonb_build_object(
                   'membershipId', sh.membership_id,
                   'reported', true,
                   'proportionBasisPoints', sh.proportion_basis_points,
                   'shareCents', sh.share_cents
                 )
                 order by sh.proportion_basis_points desc, sh.membership_id
               )
        from app.split_snapshot_share sh
        where sh.snapshot_id = v_snapshot.id
      ), '[]'::jsonb)
    );
  end if;

  select t.total_cents into v_total
  from private.split_expense_total(p_organizer_id, array[p_month]) as t;

  select count(*) into v_missing
  from app.membership m
  where m.organizer_id = p_organizer_id
    and m.status = 'active'
    and not exists (
      select 1 from app.monthly_income i
      where i.organizer_id = p_organizer_id and i.month = p_month and i.membership_id = m.id
    );

  v_status := case
    when v_missing > 0 then 'missing'
    when v_total = 0 then 'no-split'
    else 'complete'
  end;

  return jsonb_build_object(
    'status', v_status,
    'month', p_month,
    'splitTotalCents', v_total,
    'members', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'membershipId', f.membership_id,
                 'reported', f.amount is not null,
                 'amountCents',
                   case when f.visibility = 'amount' then f.amount::bigint end,
                 'proportionBasisPoints',
                   case when v_status <> 'missing'
                     then (f.bp_floor + case when f.rank <= f.bp_left then 1 else 0 end)::integer
                   end,
                 'shareCents',
                   case when v_status = 'complete'
                     then (f.share_floor + case when f.rank <= f.share_left then 1 else 0 end)::bigint
                   end
               )
               order by f.joined_at, f.membership_id
             )
      from (
        select c.*,
               v_total - sum(c.share_floor) over () as share_left,
               10000 - sum(c.bp_floor) over () as bp_left
        from (
          select b.*,
                 case when b.income_sum > 0 and b.amount is not null
                   then div(v_total::numeric * b.amount, b.income_sum) else 0 end as share_floor,
                 case when b.income_sum > 0 and b.amount is not null
                   then div(10000 * b.amount, b.income_sum) else 0 end as bp_floor
          from (
            select m.id as membership_id,
                   m.joined_at,
                   i.amount_cents::numeric as amount,
                   coalesce(st.visibility, 'proportion') as visibility,
                   sum(i.amount_cents::numeric) over () as income_sum,
                   row_number() over (
                     order by i.amount_cents desc nulls last, i.reported_at, m.id
                   ) as rank
            from app.membership m
            left join app.monthly_income i
              on i.organizer_id = p_organizer_id and i.month = p_month and i.membership_id = m.id
            left join app.income_sharing_settings st on st.membership_id = m.id
            where m.organizer_id = p_organizer_id
              and m.status = 'active'
          ) as b
        ) as c
      ) as f
    ), '[]'::jsonb)
  );
end;
$$;

-- BR20.9, BR20.6, BR20.13, NFR3.29, NFR9.26, NFR9.28, NFR1.23, NFR10.15 (plan adjustment 2): the
-- freeze of the closed months and the cleanup of a membership's incomes and preference. Three
-- cases (security-design.md, "Congelamento e repetição"):
--   1. valid: a membership ended in this very transaction (`ended_at = now()`, the start of the
--      transaction) by U3's restricted functions, with reason left, removed or account-deleted;
--      or, with reason consent-withdrawn, the caller's own active membership;
--   2. repetition: an ended membership that has no income nor preference left does nothing;
--   3. anything else (an active membership, or one ended in another transaction that still has
--      incomes) raises an error and rolls the caller's transaction back.
-- The incomes of the organizer are locked first, so an income written at the same time either
-- enters the frozen month or leaves it open (NFR9.28). The closed months are the months up to
-- the current one in which every member of that instant (today's active members plus the one
-- leaving) has an income, not frozen yet. They are written in two batch statements, with no
-- income value; only then the membership's incomes and preference are deleted. Answers how many
-- months were frozen; never an income.
create or replace function app.freeze_split_on_exit(p_membership_id uuid, p_reason text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target app.membership%rowtype;
  v_current text := to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM');
  v_participants uuid[];
  v_months text[];
  v_snapshots uuid[];
begin
  if (select auth.uid()) is null then
    raise exception 'freeze_split_on_exit: no caller' using errcode = '42501';
  end if;
  if p_reason is null
     or p_reason not in ('left', 'removed', 'account-deleted', 'consent-withdrawn') then
    raise exception 'freeze_split_on_exit: invalid reason' using errcode = '22023';
  end if;

  select * into v_target
  from app.membership m
  where m.id = p_membership_id
  for update;
  if not found then
    raise exception 'freeze_split_on_exit: no such membership' using errcode = '42501';
  end if;

  if p_reason = 'consent-withdrawn' then
    if v_target.status <> 'active' or v_target.person_id <> (select auth.uid()) then
      raise exception 'freeze_split_on_exit: only the caller withdraws her own consent'
        using errcode = '42501';
    end if;
  elsif v_target.status <> 'ended' then
    raise exception 'freeze_split_on_exit: the membership has not ended' using errcode = '42501';
  elsif v_target.ended_at <> now() then
    if exists (select 1 from app.monthly_income i where i.membership_id = v_target.id)
       or exists (select 1 from app.income_sharing_settings s where s.membership_id = v_target.id)
    then
      raise exception 'freeze_split_on_exit: the membership did not end in this transaction'
        using errcode = '42501';
    end if;
    -- Already handled: a repetition does nothing (NFR9.26).
    return 0;
  end if;

  perform 1
  from app.monthly_income i
  where i.organizer_id = v_target.organizer_id
  order by i.id
  for update;

  select array_agg(m.id order by m.id) into v_participants
  from app.membership m
  where m.organizer_id = v_target.organizer_id
    and (m.status = 'active' or m.id = v_target.id);

  if coalesce(cardinality(v_participants), 0) >= 2 then
    select coalesce(array_agg(x.month order by x.month), '{}') into v_months
    from (
      select i.month
      from app.monthly_income i
      where i.organizer_id = v_target.organizer_id
        and i.membership_id = any(v_participants)
        and i.month <= v_current
      group by i.month
      having count(*) = cardinality(v_participants)
    ) as x
    where not exists (
      select 1 from app.split_snapshot s
      where s.organizer_id = v_target.organizer_id and s.month = x.month
    );
  else
    v_months := '{}';
  end if;

  if cardinality(v_months) > 0 then
    with written as (
      insert into app.split_snapshot (organizer_id, month, split_total_cents,
                                      reason_membership_id, reason)
      select v_target.organizer_id, t.month, t.total_cents, v_target.id, p_reason
      from private.split_expense_total(v_target.organizer_id, v_months) as t
      on conflict (organizer_id, month) do nothing
      returning id
    )
    select coalesce(array_agg(w.id), '{}') into v_snapshots from written as w;

    insert into app.split_snapshot_share (snapshot_id, membership_id, proportion_basis_points,
                                          share_cents)
    select f.snapshot_id,
           f.membership_id,
           (f.bp_floor + case when f.rank <= f.bp_left then 1 else 0 end)::integer,
           (f.share_floor + case when f.rank <= f.share_left then 1 else 0 end)::bigint
    from (
      select c.*,
             c.total - sum(c.share_floor) over (partition by c.snapshot_id) as share_left,
             10000 - sum(c.bp_floor) over (partition by c.snapshot_id) as bp_left
      from (
        select b.*,
               div(b.total::numeric * b.amount, b.income_sum) as share_floor,
               div(10000 * b.amount, b.income_sum) as bp_floor
        from (
          select s.id as snapshot_id,
                 s.split_total_cents as total,
                 i.membership_id,
                 i.amount_cents::numeric as amount,
                 sum(i.amount_cents::numeric) over (partition by s.id) as income_sum,
                 row_number() over (
                   partition by s.id
                   order by i.amount_cents desc, i.reported_at, i.membership_id
                 ) as rank
          from app.split_snapshot s
          join app.monthly_income i
            on i.organizer_id = s.organizer_id and i.month = s.month
          where s.id = any(v_snapshots)
            and i.membership_id = any(v_participants)
        ) as b
      ) as c
    ) as f;
  else
    v_snapshots := '{}';
  end if;

  delete from app.monthly_income i where i.membership_id = v_target.id;
  delete from app.income_sharing_settings s where s.membership_id = v_target.id;

  return cardinality(v_snapshots);
end;
$$;

-- F6, BR20.6, NFR7.15: "Parar de usar minha renda". Freezes the closed months with reason
-- consent-withdrawn for the caller's own active membership, then deletes her incomes and her
-- preference in that organizer. Answers how many months were frozen.
create or replace function app.withdraw_income_consent(p_organizer_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_membership uuid;
begin
  select m.id into v_membership
  from app.membership m
  where m.organizer_id = p_organizer_id
    and m.person_id = (select auth.uid())
    and m.status = 'active';
  if (select auth.uid()) is null or v_membership is null then
    raise exception 'withdraw_income_consent: the caller is not an active member'
      using errcode = '42501';
  end if;
  return app.freeze_split_on_exit(v_membership, 'consent-withdrawn');
end;
$$;

-- BR20.13, NFR9.26: the IncomeSplit reaction to OrganizerDeleted, only for the active owner, as
-- the U2 and U4 cleanups (they ran before it). Deletes the shares, the snapshots, the incomes and
-- the preferences of the organizer; repeating it finds nothing.
create or replace function app.delete_organizer_income_split(p_organizer_id uuid)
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
    raise exception 'delete_organizer_income_split: the caller is not an active owner'
      using errcode = '42501';
  end if;

  delete from app.split_snapshot_share sh
   using app.split_snapshot s
   where s.id = sh.snapshot_id
     and s.organizer_id = p_organizer_id;
  delete from app.split_snapshot s where s.organizer_id = p_organizer_id;
  delete from app.monthly_income i where i.organizer_id = p_organizer_id;
  delete from app.income_sharing_settings st where st.organizer_id = p_organizer_id;
end;
$$;

revoke all on function app.month_split(uuid, text) from public, anon, service_role;
revoke all on function app.freeze_split_on_exit(uuid, text) from public, anon, service_role;
revoke all on function app.withdraw_income_consent(uuid) from public, anon, service_role;
revoke all on function app.delete_organizer_income_split(uuid) from public, anon, service_role;

grant execute on function app.month_split(uuid, text) to authenticated;
grant execute on function app.freeze_split_on_exit(uuid, text) to authenticated;
grant execute on function app.withdraw_income_consent(uuid) to authenticated;
grant execute on function app.delete_organizer_income_split(uuid) to authenticated;
