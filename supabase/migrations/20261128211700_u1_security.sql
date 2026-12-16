-- U1 security migration (hand-written). Source: nfr-design/security-design.md, sections 2 and 3.
--
-- * `private` schema: rate-limit attempts and request metrics (no personal data).
-- * `app_server`: the login role of the application. LOGIN NOINHERIT NOBYPASSRLS, member of
--   `authenticated`, no table privilege of its own. The password is never in this file: it is
--   set from the environment after the role exists (docs/operacao/ambientes.md, NFR4.4).
-- * ENABLE + FORCE ROW LEVEL SECURITY on every table of `app` and `private`.
-- * `app.is_active_member`, the read and insert policies, and the column privileges.
-- * `private.*` functions, SECURITY DEFINER, executable only by `app_server`.

-- ---------------------------------------------------------------------------------------
-- private schema
-- ---------------------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public;

-- Attempts of sign-in, sign-up and resend. `key_hash` is an HMAC of the normalised email or of
-- the client address, computed by the server with a secret: the value is never stored (NFR3.7).
create table private.auth_attempt (
  key_hash text not null,
  action text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  constraint auth_attempt_pkey primary key (action, key_hash, window_start),
  constraint auth_attempt_count_non_negative check (count >= 0)
);

-- One row per server request, written after the response (NFR13.5, NFR13.6).
create table private.request_metric (
  day date not null,
  route text not null,
  outcome text not null,
  duration_ms integer not null,
  constraint request_metric_duration_non_negative check (duration_ms >= 0),
  constraint request_metric_route_length check (char_length(route) between 1 and 100),
  constraint request_metric_outcome_length check (char_length(outcome) between 1 and 40)
);

-- ---------------------------------------------------------------------------------------
-- app_server role (NFR4.4)
-- ---------------------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'app_server') then
    create role app_server login noinherit nobypassrls nocreatedb nocreaterole;
  end if;
end
$$;

-- Query timeout of 5 s per command (reliability-design.md).
alter role app_server set statement_timeout = '5s';
-- May only assume `authenticated` inside a transaction; never inherits its privileges.
grant authenticated to app_server with inherit false, set true;
grant usage on schema private to app_server;

-- ---------------------------------------------------------------------------------------
-- Row Level Security on every table (NFR3.1)
-- ---------------------------------------------------------------------------------------
alter table app.user_profile enable row level security;
alter table app.user_profile force row level security;
alter table app.organizer enable row level security;
alter table app.organizer force row level security;
alter table app.membership enable row level security;
alter table app.membership force row level security;
alter table app.category enable row level security;
alter table app.category force row level security;
alter table app.transaction enable row level security;
alter table app.transaction force row level security;
alter table private.auth_attempt enable row level security;
alter table private.auth_attempt force row level security;
alter table private.request_metric enable row level security;
alter table private.request_metric force row level security;

-- ---------------------------------------------------------------------------------------
-- Membership check used by the policies (the only cross-component table read, R-04)
-- ---------------------------------------------------------------------------------------
create or replace function app.is_active_member(p_organizer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from app.membership m
    where m.organizer_id = p_organizer_id
      and m.person_id = (select auth.uid())
      and m.status = 'active'
  );
$$;

revoke all on function app.is_active_member(uuid) from public, anon, service_role;
grant execute on function app.is_active_member(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------
-- Policies (security-design.md §3). Without claims, auth.uid() is null and no row passes.
-- ---------------------------------------------------------------------------------------
-- user_profile: only the person herself.
create policy user_profile_select on app.user_profile
  for select to authenticated
  using (person_id = (select auth.uid()));
create policy user_profile_insert on app.user_profile
  for insert to authenticated
  with check (person_id = (select auth.uid()));
create policy user_profile_update on app.user_profile
  for update to authenticated
  using (person_id = (select auth.uid()))
  with check (person_id = (select auth.uid()));

-- organizer: members read; in U1 a person only creates her own personal organizer.
-- No update or delete policy in U1 (BR2.3).
create policy organizer_select on app.organizer
  for select to authenticated
  using (app.is_active_member(id) or personal_owner_id = (select auth.uid()));
create policy organizer_insert on app.organizer
  for insert to authenticated
  with check (kind = 'personal' and personal_owner_id = (select auth.uid()));

-- membership: members read; the first owner membership of the person's own personal organizer;
-- the person updates only her own memberships (column privileges limit it to last_used_at).
create policy membership_select on app.membership
  for select to authenticated
  using (app.is_active_member(organizer_id));
create policy membership_insert on app.membership
  for insert to authenticated
  with check (
    person_id = (select auth.uid())
    and role = 'owner'
    and status = 'active'
    and exists (
      select 1
      from app.organizer o
      where o.id = membership.organizer_id
        and o.kind = 'personal'
        and o.personal_owner_id = (select auth.uid())
    )
  );
create policy membership_update on app.membership
  for update to authenticated
  using (person_id = (select auth.uid()))
  with check (person_id = (select auth.uid()));

-- category: active members read and insert. No update policy in U1.
create policy category_select on app.category
  for select to authenticated
  using (app.is_active_member(organizer_id));
create policy category_insert on app.category
  for insert to authenticated
  with check (app.is_active_member(organizer_id));

-- transaction: active members read; insert only with the caller's own active membership as author.
create policy transaction_select on app.transaction
  for select to authenticated
  using (app.is_active_member(organizer_id));
create policy transaction_insert on app.transaction
  for insert to authenticated
  with check (
    app.is_active_member(organizer_id)
    and exists (
      select 1
      from app.membership m
      where m.id = transaction.author_membership_id
        and m.organizer_id = transaction.organizer_id
        and m.person_id = (select auth.uid())
        and m.status = 'active'
    )
  );

-- ---------------------------------------------------------------------------------------
-- Table and column privileges (security-design.md §3, "Privilégios por coluna")
-- ---------------------------------------------------------------------------------------
revoke all on schema app from public, anon, service_role;
revoke all on all tables in schema app from public, anon, authenticated, service_role;
revoke all on all tables in schema private from public, anon, authenticated, service_role;

grant usage on schema app to authenticated;
grant select, insert on all tables in schema app to authenticated;
-- Only these columns can be changed by the person. No DELETE in U1.
grant update (last_used_at) on app.membership to authenticated;
grant update (display_name) on app.user_profile to authenticated;

-- ---------------------------------------------------------------------------------------
-- private functions: rate limiter, health and metrics (path without a person)
-- ---------------------------------------------------------------------------------------
-- Counts one attempt for the key in the current fixed window and answers whether the attempt
-- is still within the limit. Atomic: INSERT ... ON CONFLICT DO UPDATE locks the key's row.
create or replace function private.check_attempt(
  p_action text,
  p_key_hash text,
  p_max integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window_start timestamptz;
  v_count integer;
begin
  if p_max < 1 or p_window_seconds < 1 then
    raise exception 'check_attempt: invalid limit' using errcode = '22023';
  end if;
  v_window_start := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into private.auth_attempt as a (key_hash, action, window_start, count)
  values (p_key_hash, p_action, v_window_start, 1)
  on conflict (action, key_hash, window_start)
  do update set count = a.count + 1
  returning a.count into v_count;

  -- Windows are at most 1 hour long: rows whose window ended more than 24 hours ago go away,
  -- at most 100 per call.
  delete from private.auth_attempt
  where ctid in (
    select ctid from private.auth_attempt
    where window_start < now() - interval '25 hours'
    limit 100
  );

  return v_count <= p_max;
end;
$$;

-- Read-only: whether the key already reached the limit of failures in the current window.
create or replace function private.is_blocked(
  p_action text,
  p_key_hash text,
  p_max integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_max < 1 or p_window_seconds < 1 then
    raise exception 'is_blocked: invalid limit' using errcode = '22023';
  end if;
  select a.count into v_count
  from private.auth_attempt a
  where a.action = p_action
    and a.key_hash = p_key_hash
    and a.window_start = to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  return coalesce(v_count, 0) >= p_max;
end;
$$;

-- Adds one failure for the key in the current window (wrong password).
create or replace function private.record_failure(
  p_action text,
  p_key_hash text,
  p_window_seconds integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_window_seconds < 1 then
    raise exception 'record_failure: invalid window' using errcode = '22023';
  end if;
  insert into private.auth_attempt as a (key_hash, action, window_start, count)
  values (
    p_key_hash,
    p_action,
    to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds),
    1
  )
  on conflict (action, key_hash, window_start)
  do update set count = a.count + 1;

  delete from private.auth_attempt
  where ctid in (
    select ctid from private.auth_attempt
    where window_start < now() - interval '25 hours'
    limit 100
  );
end;
$$;

-- Health check (NFR9.6): answers when the database is reachable and migrated.
create or replace function private.health()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from pg_catalog.pg_namespace where nspname = 'app');
$$;

-- Request metric, written after the response (NFR13.5, NFR13.6). Rows older than 90 days go
-- away, at most 100 per call.
create or replace function private.record_metric(
  p_route text,
  p_outcome text,
  p_duration_ms integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.request_metric (day, route, outcome, duration_ms)
  values ((now() at time zone 'America/Sao_Paulo')::date, p_route, p_outcome, greatest(p_duration_ms, 0));

  delete from private.request_metric
  where ctid in (
    select ctid from private.request_metric
    where day < (now() at time zone 'America/Sao_Paulo')::date - 90
    limit 100
  );
end;
$$;

revoke all on function private.check_attempt(text, text, integer, integer) from public, anon, authenticated, service_role;
revoke all on function private.is_blocked(text, text, integer, integer) from public, anon, authenticated, service_role;
revoke all on function private.record_failure(text, text, integer) from public, anon, authenticated, service_role;
revoke all on function private.health() from public, anon, authenticated, service_role;
revoke all on function private.record_metric(text, text, integer) from public, anon, authenticated, service_role;

grant execute on function private.check_attempt(text, text, integer, integer) to app_server;
grant execute on function private.is_blocked(text, text, integer, integer) to app_server;
grant execute on function private.record_failure(text, text, integer) to app_server;
grant execute on function private.health() to app_server;
grant execute on function private.record_metric(text, text, integer) to app_server;
