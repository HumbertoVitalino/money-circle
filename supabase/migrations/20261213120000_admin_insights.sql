-- Intent 261213-pre-release-admin (hand-written): the administrator's panel and its daily series.
-- Sources: inception/requirements-analysis/requirements.md (FR2, FR3, FR4, NFR1, NFR2, NFR6) and
-- construction/code-generation/code-generation-plan.md, Step 3.
--
-- Only additions: nothing is dropped nor renamed, so the code of the previous deployment keeps
-- working (NFR6). The only change to an existing object is the job check of private.job_run_log,
-- replaced by a wider one that every existing row already satisfies.
--
-- * private.admin: who is an administrator, by the person's identifier and the date it was added;
--   never the email (FR2.1). It references app.user_profile with ON DELETE CASCADE, so the account
--   deletion takes the person out (FR2.3), and app.user_profile stays the only table outside auth
--   that references auth.users (security-design §6 of 261127, checked by the U7 migration).
-- * private.daily_metric: one row per Brasília day and number, only the day, the name of the number
--   and its count (FR4.1, FR4.4, NFR2). No deletion term: the rows carry no person.
-- * Both tables: Row Level Security enabled and forced, no policy, every privilege revoked, like
--   private.job_run_log (NFR1).
-- * private.metric_counts: the counts of each Brasília day of a range (internal, no grant).
-- * private.record_daily_metrics: the daily job, idempotent (FR4.2); pg_cron at 06:00 UTC, 03:00 in
--   Brasília, before cleanup_unactivated_users (06:30 UTC) removes the unactivated sign-ups (FR4.1).
-- * app.admin_overview and app.admin_series: the only way out of the numbers, SECURITY DEFINER with
--   a fixed search_path, checking in the database that the caller is in private.admin; anyone else
--   gets insufficient_privilege without any detail (NFR1). They answer only counts (NFR2).
--
-- Definitions (requirements.md, "Premissas"):
-- * signups: rows of auth.users by created_at (the total shows only who still exists; the daily
--   series keeps the day's number before the unactivated accounts go away after 7 days).
-- * activations: app.user_profile.activated_at.
-- * acceptances_signup / acceptances_before_you_start: app.policy_acceptance by channel.
-- * shared_organizers: app.organizer with kind = 'shared', by created_at.
-- * invitations_sent: the application counter of private.invite_quota (kind = 'app'), one row per
--   UTC day (21:00 to 21:00 in Brasília), counted on the UTC date of its window. The function that
--   takes the quota deletes the counters of ended days, so the total is the sum of the recorded
--   series plus the live counters of the days after the last recorded one.
-- * invitations_accepted: app.membership with role = 'member' in a shared organizer, by joined_at.
-- * first_expenses: each person counted on the day of the first expense she registered, by
--   created_at; recurring occurrences and installments, written by the database, do not count.
-- * expenses_recorded: expenses registered by the person (same exclusion), by created_at.
-- * active people (7 and 30 days): who registered at least one entry (expense or income, same
--   exclusion) in the period; the database keeps no visit of the app.

-- ---------------------------------------------------------------------------------------
-- private.admin (FR2.1, FR2.3)
-- ---------------------------------------------------------------------------------------
create table private.admin (
  person_id uuid not null,
  created_at timestamptz not null default now(),
  constraint admin_pkey primary key (person_id),
  constraint admin_person_id_fk foreign key (person_id)
    references app.user_profile (person_id) on delete cascade
);

-- ---------------------------------------------------------------------------------------
-- private.daily_metric (FR4.1, FR4.4)
-- ---------------------------------------------------------------------------------------
create table private.daily_metric (
  day date not null,
  metric text not null,
  value bigint not null,
  recorded_at timestamptz not null default now(),
  constraint daily_metric_pkey primary key (day, metric),
  constraint daily_metric_metric_valid check (
    metric in (
      'signups',
      'activations',
      'acceptances_signup',
      'acceptances_before_you_start',
      'shared_organizers',
      'invitations_sent',
      'invitations_accepted',
      'first_expenses',
      'expenses_recorded'
    )
  ),
  constraint daily_metric_value_non_negative check (value >= 0)
);

-- ---------------------------------------------------------------------------------------
-- Row Level Security and privileges (NFR1): no policy, so no role but the owner reads a row.
-- ---------------------------------------------------------------------------------------
alter table private.admin enable row level security;
alter table private.admin force row level security;
alter table private.daily_metric enable row level security;
alter table private.daily_metric force row level security;

revoke all on private.admin from public, anon, authenticated, service_role, app_server;
revoke all on private.daily_metric from public, anon, authenticated, service_role, app_server;

-- ---------------------------------------------------------------------------------------
-- private.job_run_log accepts the new job (FR4.2). The new check is wider than the old one, so
-- every existing row satisfies it.
-- ---------------------------------------------------------------------------------------
alter table private.job_run_log drop constraint job_run_log_job_valid;
alter table private.job_run_log add constraint job_run_log_job_valid check (
  job in (
    'revoke_idle_sessions',
    'cleanup_unactivated_users',
    'purge_deletion_log',
    'purge_recovery_link_use',
    'record_daily_metrics'
  )
);

-- ---------------------------------------------------------------------------------------
-- private.metric_counts: the counts of every Brasília day from p_from to p_to, one row per day
-- and number, zero when nothing happened that day. Internal: no role may execute it.
-- ---------------------------------------------------------------------------------------
create or replace function private.metric_counts(p_from date, p_to date)
returns table (day date, metric text, value bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with bounds as (
    select (p_from::timestamp at time zone 'America/Sao_Paulo') as lo,
           ((p_to + 1)::timestamp at time zone 'America/Sao_Paulo') as hi
  ),
  days as (
    select g.d::date as day
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') as g(d)
  ),
  names as (
    select n.metric
    from unnest(array[
      'signups',
      'activations',
      'acceptances_signup',
      'acceptances_before_you_start',
      'shared_organizers',
      'invitations_sent',
      'invitations_accepted',
      'first_expenses',
      'expenses_recorded'
    ]) as n(metric)
  ),
  registered as (
    -- Entries registered by the person: the database writes the recurring occurrences and the
    -- installments, which carry their series or purchase.
    select t.kind, t.created_at, m.person_id
    from app.transaction t
    join app.membership m on m.id = t.author_membership_id
    where t.recurring_series_id is null
      and t.installment_purchase_id is null
  ),
  counted as (
    select (u.created_at at time zone 'America/Sao_Paulo')::date as day,
           'signups'::text as metric, count(*)::bigint as value
    from auth.users u, bounds b
    where u.created_at >= b.lo and u.created_at < b.hi
    group by 1
    union all
    select (p.activated_at at time zone 'America/Sao_Paulo')::date, 'activations', count(*)
    from app.user_profile p, bounds b
    where p.activated_at >= b.lo and p.activated_at < b.hi
    group by 1
    union all
    select (a.accepted_at at time zone 'America/Sao_Paulo')::date,
           case a.channel when 'signup-form' then 'acceptances_signup'
                          else 'acceptances_before_you_start' end,
           count(*)
    from app.policy_acceptance a, bounds b
    where a.accepted_at >= b.lo and a.accepted_at < b.hi
    group by 1, 2
    union all
    select (o.created_at at time zone 'America/Sao_Paulo')::date, 'shared_organizers', count(*)
    from app.organizer o, bounds b
    where o.kind = 'shared' and o.created_at >= b.lo and o.created_at < b.hi
    group by 1
    union all
    select (q.window_start at time zone 'UTC')::date, 'invitations_sent', sum(q.count)::bigint
    from private.invite_quota q
    where q.kind = 'app'
      and q.key_hash = 'app'
      and (q.window_start at time zone 'UTC')::date between p_from and p_to
    group by 1
    union all
    select (m.joined_at at time zone 'America/Sao_Paulo')::date, 'invitations_accepted', count(*)
    from app.membership m
    join app.organizer o on o.id = m.organizer_id, bounds b
    where o.kind = 'shared' and m.role = 'member'
      and m.joined_at >= b.lo and m.joined_at < b.hi
    group by 1
    union all
    select (f.first_at at time zone 'America/Sao_Paulo')::date, 'first_expenses', count(*)
    from (
      select r.person_id, min(r.created_at) as first_at
      from registered r
      where r.kind = 'expense' and r.person_id is not null
      group by r.person_id
    ) f, bounds b
    where f.first_at >= b.lo and f.first_at < b.hi
    group by 1
    union all
    select (r.created_at at time zone 'America/Sao_Paulo')::date, 'expenses_recorded', count(*)
    from registered r, bounds b
    where r.kind = 'expense' and r.created_at >= b.lo and r.created_at < b.hi
    group by 1
  )
  select d.day, n.metric, coalesce(sum(c.value), 0)::bigint as value
  from days d
  cross join names n
  left join counted c on c.day = d.day and c.metric = n.metric
  group by d.day, n.metric
  order by d.day, n.metric;
$$;

revoke all on function private.metric_counts(date, date)
  from public, anon, authenticated, service_role, app_server;

-- ---------------------------------------------------------------------------------------
-- private.record_daily_metrics: the daily job (FR4.1, FR4.2, FR4.3). Records yesterday (Brasília)
-- in private.daily_metric; ON CONFLICT DO NOTHING keeps the first row of a day, so a second run
-- neither duplicates nor changes it. Nothing is rebuilt for past days. Each run writes one row in
-- private.job_run_log with the pattern of the other jobs: for this job `removed` is the number of
-- rows written by the run (0 on a repeated run) and `pending` is always 0; a failure is recorded
-- with ok = false and its partial work is rolled back.
-- ---------------------------------------------------------------------------------------
create or replace function private.record_daily_metrics()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'America/Sao_Paulo')::date - 1;
  v_written integer := 0;
begin
  begin
    insert into private.daily_metric (day, metric, value)
    select c.day, c.metric, c.value
    from private.metric_counts(v_day, v_day) c
    on conflict (day, metric) do nothing;
    get diagnostics v_written = row_count;
  exception when others then
    insert into private.job_run_log (job, removed, pending, ok)
    values ('record_daily_metrics', 0, 0, false);
    return 0;
  end;
  insert into private.job_run_log (job, removed, pending, ok)
  values ('record_daily_metrics', v_written, 0, true);
  return v_written;
end;
$$;

revoke all on function private.record_daily_metrics()
  from public, anon, authenticated, service_role, app_server;

select cron.schedule('record_daily_metrics', '0 6 * * *', 'select private.record_daily_metrics()');

-- ---------------------------------------------------------------------------------------
-- app.admin_overview (FR3.1, FR3.3 to FR3.6, FR3.8, NFR1, NFR2): the panel's numbers, only
-- counts, computed now. Who is not in private.admin gets insufficient_privilege, no detail.
-- ---------------------------------------------------------------------------------------
create or replace function app.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_yesterday date := v_today - 1;
  v_last_invites date;
  v_totals jsonb;
  v_day jsonb;
  v_funnel jsonb;
  v_usage jsonb;
  v_health jsonb;
  v_jobs jsonb;
begin
  if not exists (select 1 from private.admin a where a.person_id = (select auth.uid())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select max(d.day) into v_last_invites
  from private.daily_metric d
  where d.metric = 'invitations_sent';

  v_totals := jsonb_build_object(
    'signups', (select count(*) from auth.users u),
    'activations', (select count(*) from app.user_profile p where p.activated_at is not null),
    'acceptances_signup',
      (select count(*) from app.policy_acceptance a where a.channel = 'signup-form'),
    'acceptances_before_you_start',
      (select count(*) from app.policy_acceptance a where a.channel = 'before-you-start'),
    'shared_organizers', (select count(*) from app.organizer o where o.kind = 'shared'),
    'invitations_sent',
      (select coalesce(sum(d.value), 0) from private.daily_metric d
       where d.metric = 'invitations_sent')
      + (select coalesce(sum(q.count), 0) from private.invite_quota q
         where q.kind = 'app' and q.key_hash = 'app'
           and (v_last_invites is null or (q.window_start at time zone 'UTC')::date > v_last_invites)),
    'invitations_accepted',
      (select count(*) from app.membership m join app.organizer o on o.id = m.organizer_id
       where o.kind = 'shared' and m.role = 'member'),
    'first_expenses',
      (select count(distinct m.person_id)
       from app.transaction t join app.membership m on m.id = t.author_membership_id
       where t.kind = 'expense' and t.recurring_series_id is null
         and t.installment_purchase_id is null and m.person_id is not null)
  );

  select jsonb_object_agg(c.metric, c.value) into v_day
  from private.metric_counts(v_yesterday, v_yesterday) c;

  select jsonb_object_agg(t.key, jsonb_build_object('total', t.value, 'yesterday', v_day -> t.key))
  into v_funnel
  from jsonb_each(v_totals) t;

  with registered as (
    select t.created_at, m.person_id
    from app.transaction t
    join app.membership m on m.id = t.author_membership_id
    where t.recurring_series_id is null
      and t.installment_purchase_id is null
      and m.person_id is not null
      and t.created_at >= now() - interval '30 days'
  )
  select jsonb_build_object(
    'active_7d',
      (select count(distinct r.person_id) from registered r
       where r.created_at >= now() - interval '7 days'),
    'active_30d', (select count(distinct r.person_id) from registered r),
    'expenses_yesterday', coalesce((v_day ->> 'expenses_recorded')::bigint, 0),
    'people_with_card',
      (select count(distinct c.person_id) from app.card c where c.archived_at is null),
    'people_with_savings_box',
      (select count(distinct s.person_id) from app.savings_box s where s.archived_at is null),
    'people_with_benefit',
      (select count(distinct b.person_id) from app.benefit b where b.archived_at is null)
  ) into v_usage;

  -- FR3.6: yesterday's requests; the record action kept its two route names
  -- (scripts/check-daily-indicators.mjs).
  select jsonb_build_object(
    'requests', count(*),
    'unexpected', count(*) filter (where r.outcome = 'unexpected'),
    'records',
      count(*) filter (where r.route in ('action:recordTransaction', 'transaction.record')),
    'record_p95_ms',
      round(percentile_cont(0.95) within group (order by r.duration_ms)
            filter (where r.route in ('action:recordTransaction', 'transaction.record')))::bigint
  ) into v_health
  from private.request_metric r
  where r.day = v_yesterday;

  select coalesce(
           jsonb_agg(jsonb_build_object(
             'job', l.job, 'ran_at', l.ran_at, 'ok', l.ok,
             'removed', l.removed, 'pending', l.pending
           ) order by l.job),
           '[]'::jsonb)
  into v_jobs
  from (
    select distinct on (j.job) j.job, j.ran_at, j.ok, j.removed, j.pending
    from private.job_run_log j
    order by j.job, j.ran_at desc, j.id desc
  ) l;

  return jsonb_build_object(
    'computed_at', now(),
    'yesterday', v_yesterday,
    'funnel', v_funnel,
    'usage', v_usage,
    'health', v_health || jsonb_build_object('jobs', v_jobs)
  );
end;
$$;

-- ---------------------------------------------------------------------------------------
-- app.admin_series (FR3.7, FR3.8): the recorded rows of the last 30 or 90 days up to yesterday,
-- and when the last row was recorded. A day without a row is absent, never zero; the panel shows
-- it as "sem registro".
-- ---------------------------------------------------------------------------------------
create or replace function app.admin_series(p_days integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_to date := (now() at time zone 'America/Sao_Paulo')::date - 1;
  v_from date;
  v_rows jsonb;
  v_last timestamptz;
begin
  if not exists (select 1 from private.admin a where a.person_id = (select auth.uid())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_days is null or p_days not in (30, 90) then
    raise exception 'admin_series: days' using errcode = '22023';
  end if;
  v_from := v_to - (p_days - 1);

  select coalesce(
           jsonb_agg(jsonb_build_object('day', d.day, 'metric', d.metric, 'value', d.value)
                     order by d.day, d.metric),
           '[]'::jsonb)
  into v_rows
  from private.daily_metric d
  where d.day between v_from and v_to;

  select max(d.recorded_at) into v_last from private.daily_metric d;

  return jsonb_build_object(
    'from', v_from,
    'to', v_to,
    'rows', v_rows,
    'last_recorded_at', v_last
  );
end;
$$;

revoke all on function app.admin_overview() from public, anon, service_role, app_server;
revoke all on function app.admin_series(integer) from public, anon, service_role, app_server;
grant execute on function app.admin_overview() to authenticated;
grant execute on function app.admin_series(integer) to authenticated;
