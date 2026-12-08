-- Intent 261206 (account-income-evolution), U4: the write of the stored balance summary is refused
-- only by a mark that reaches the months it writes (ADR-012; NFR1.32, NFR1.40, NFR9.1).
-- The panel computes her month in one person transaction. When a recurring series of one of her
-- organizers is behind in the current month, the Ledger writes its occurrence inside that same
-- transaction (contract 2, getMyShareInputs), and app.transaction's trigger marks everyone of the
-- organizer from the current month. app.save_my_balance_summary (20261208092800) refused any mark
-- of the transaction itself, so that visit stored nothing and the next visit computed every month
-- from the start again (36 months in the reference volume). A mark from month M only invalidates
-- the months from M on: it says nothing about the months before it. Now a mark the read did not
-- see (committed after the read, or left by this very transaction) refuses the write only when it
-- reaches a month being written (null, from her start, or not after the last month written).
-- Otherwise the months are written and that mark is kept, not consumed: the months from it are
-- computed again by the next read. The marks of this very transaction are never consumed.
-- Only forward: 20261208092800 is not edited. Same signature, body otherwise unchanged, same
-- owner and privileges; the previous publication's code calls it the same way.

-- Writes the caller's recomputed past months, read with the snapshot `p_version`. One write per
-- person at a time (a transaction advisory lock): two writes never mix their rows. Writes only the
-- past months from her start (never the current month nor a later one in São Paulo, nothing
-- without a starting wealth). Writes nothing and answers false when a mark the read did not see
-- (committed after the read, or left by this very transaction) reaches the months written: null
-- or not after the last of them. Otherwise writes the months, deletes only the marks the read saw
-- (never one of this transaction) and, when it stopped before the month before the current one,
-- appends a mark at the month after the last one written. A mark the read did not see stays, and
-- the months from it are computed again. The cents arrive as text.
create or replace function app.save_my_balance_summary(p_version text, p_months jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := (select auth.uid());
  v_current date := date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date;
  v_own xid8 := pg_current_xact_id_if_assigned();
  v_snapshot pg_snapshot;
  v_start date;
  v_last date;
  v_absorbed boolean;
  v_rest date;
  v_cents constant text := '^-?[0-9]{1,18}$';
begin
  if v_person is null then
    raise exception 'save_my_balance_summary: no caller' using errcode = '42501';
  end if;
  if p_version is null or p_version !~ '^[0-9]{1,20}:[0-9]{1,20}:([0-9]{1,20}(,[0-9]{1,20})*)?$' then
    raise exception 'save_my_balance_summary: invalid version' using errcode = '22023';
  end if;
  begin
    v_snapshot := p_version::pg_snapshot;
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'save_my_balance_summary: invalid version' using errcode = '22023';
  end;
  if p_months is null or jsonb_typeof(p_months) <> 'array' then
    raise exception 'save_my_balance_summary: invalid months' using errcode = '22023';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_months) m
    where jsonb_typeof(m) <> 'object'
       or coalesce(m ->> 'month', '') !~ '^[0-9]{4}-(0[1-9]|1[0-2])$'
       or coalesce(m ->> 'incomeCents', '') !~ v_cents
       or coalesce(m ->> 'myExpensesCents', '') !~ v_cents
       or coalesce(m ->> 'closingCents', '') !~ v_cents
       or jsonb_typeof(m -> 'organizers') is distinct from 'array'
       or exists (
         select 1
         from jsonb_array_elements(m -> 'organizers') o
         where jsonb_typeof(o) <> 'object'
            or coalesce(o ->> 'organizerId', '')
               !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            or coalesce(o ->> 'myShareCents', '') !~ v_cents
            or jsonb_typeof(o -> 'left') is distinct from 'boolean'
            or jsonb_typeof(o -> 'splitStatus') is distinct from 'string'
       )
  ) then
    raise exception 'save_my_balance_summary: invalid months' using errcode = '22023';
  end if;

  select w.start_month into v_start from app.starting_wealth w where w.person_id = v_person;
  if v_start is null then
    return false;
  end if;

  -- Only the past months from the start; one entry per month (the last one given wins).
  select coalesce(jsonb_agg(x.m order by x.month), '[]'::jsonb), max(x.month)
  into p_months, v_last
  from (
    select distinct on (to_date(m ->> 'month' || '-01', 'YYYY-MM-DD'))
           to_date(m ->> 'month' || '-01', 'YYYY-MM-DD') as month,
           m
    from jsonb_array_elements(p_months) with ordinality as e(m, n)
    where to_date(m ->> 'month' || '-01', 'YYYY-MM-DD') < v_current
      and to_date(m ->> 'month' || '-01', 'YYYY-MM-DD') >= v_start
    order by to_date(m ->> 'month' || '-01', 'YYYY-MM-DD'), e.n desc
  ) x;
  if v_last is null then
    return true;
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('app.save_my_balance_summary:' || v_person::text, 0)
  );
  if exists (
    select 1
    from app.balance_dirty_log l
    where l.person_id = v_person
      and (not pg_visible_in_snapshot(l.xact_id, v_snapshot) or l.xact_id = v_own)
      and (l.from_month is null or l.from_month <= v_last)
  ) then
    return false;
  end if;

  insert into app.balance_month_summary as s
    (person_id, month, income_cents, my_expenses_cents, closing_cents)
  select v_person,
         to_date(m ->> 'month' || '-01', 'YYYY-MM-DD'),
         (m ->> 'incomeCents')::bigint,
         (m ->> 'myExpensesCents')::bigint,
         (m ->> 'closingCents')::bigint
  from jsonb_array_elements(p_months) m
  on conflict (person_id, month) do update
    set income_cents = excluded.income_cents,
        my_expenses_cents = excluded.my_expenses_cents,
        closing_cents = excluded.closing_cents,
        computed_at = now();

  delete from app.balance_month_organizer o
  using jsonb_array_elements(p_months) m
  where o.person_id = v_person
    and o.month = to_date(m ->> 'month' || '-01', 'YYYY-MM-DD');

  insert into app.balance_month_organizer
    (person_id, month, organizer_id, my_share_cents, split_status, "left")
  select v_person,
         to_date(m ->> 'month' || '-01', 'YYYY-MM-DD'),
         (o ->> 'organizerId')::uuid,
         (o ->> 'myShareCents')::bigint,
         o ->> 'splitStatus',
         (o ->> 'left')::boolean
  from jsonb_array_elements(p_months) m
  cross join lateral jsonb_array_elements(m -> 'organizers') o;

  -- The marks the read saw are now written; the months after the last one written that they
  -- invalidated are still to compute. The marks it did not see stay as they are.
  with gone as (
    delete from app.balance_dirty_log l
     where l.person_id = v_person
       and pg_visible_in_snapshot(l.xact_id, v_snapshot)
       and l.xact_id is distinct from v_own
    returning l.from_month
  )
  select count(*) > 0,
         case when bool_or(g.from_month is null) then null else min(g.from_month) end
    into v_absorbed, v_rest
  from gone g;
  v_rest := greatest(coalesce(v_rest, v_start), (v_last + interval '1 month')::date);
  if v_absorbed and v_rest < v_current then
    insert into app.balance_dirty_log (person_id, from_month) values (v_person, v_rest);
  end if;
  return true;
end;
$$;--> statement-breakpoint

revoke all on function app.save_my_balance_summary(text, jsonb) from public, anon, service_role;--> statement-breakpoint
grant execute on function app.save_my_balance_summary(text, jsonb) to authenticated;
