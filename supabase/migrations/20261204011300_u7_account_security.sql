-- U7 account security migration (hand-written). Sources: construction/u7-account/nfr-design/
-- security-design.md §1–§7 and §11, observability-design.md, and the adjustments 1–5 of the
-- code generation plan.
--
-- * private.job_run_log: one row per run of the U7 scheduled jobs (no person, no identifier).
-- * Row Level Security enabled and forced on policy_acceptance, account_deletion_log,
--   recovery_link_use and private.job_run_log. policy_acceptance: the person reads and inserts
--   only her own; the other three have no policy at all (NFR3.30).
-- * private.assert_live_session: the session of the access token still exists in auth.sessions,
--   checked in the very command that opens every person transaction (NFR14.15).
-- * app.lock_my_account, app.delete_my_account and app.delete_my_unactivated_account: the
--   all-or-nothing account deletion and the "Não quero criar a conta" removal, always on
--   auth.uid() and never on an identifier received (NFR3.31, NFR3.32, NFR9.30).
-- * app.mark_recovery_link_used and app.recovery_link_was_used: the marker of used recovery links,
--   executable only by app_server through withServerCall (plan adjustment 3).
-- * A catalog check: no table outside the auth schema references auth.users except
--   app.user_profile, which the deletion removes first (security-design §6).
-- * pg_cron and the four U7 jobs, in UTC (NFR14.8, NFR3.32, NFR12.3, NFR9.33).

-- ---------------------------------------------------------------------------------------
-- private.job_run_log (NFR13.15, NFR13.16)
-- ---------------------------------------------------------------------------------------
create table private.job_run_log (
  id bigint generated always as identity primary key,
  job text not null,
  ran_at timestamptz not null default now(),
  removed integer not null default 0,
  pending integer not null default 0,
  ok boolean not null,
  constraint job_run_log_job_valid check (
    job in ('revoke_idle_sessions', 'cleanup_unactivated_users', 'purge_deletion_log', 'purge_recovery_link_use')
  ),
  constraint job_run_log_counts_non_negative check (removed >= 0 and pending >= 0)
);
create index job_run_log_job_ran_at_idx on private.job_run_log (job, ran_at desc);

-- ---------------------------------------------------------------------------------------
-- Row Level Security (NFR3.30)
-- ---------------------------------------------------------------------------------------
alter table app.policy_acceptance enable row level security;
alter table app.policy_acceptance force row level security;
alter table app.account_deletion_log enable row level security;
alter table app.account_deletion_log force row level security;
alter table app.recovery_link_use enable row level security;
alter table app.recovery_link_use force row level security;
alter table private.job_run_log enable row level security;
alter table private.job_run_log force row level security;

-- policy_acceptance: only the person herself reads and appends; no UPDATE nor DELETE policy.
-- Only app.delete_my_account deletes the acceptances.
create policy policy_acceptance_select on app.policy_acceptance
  for select to authenticated
  using (person_id = (select auth.uid()));
create policy policy_acceptance_insert on app.policy_acceptance
  for insert to authenticated
  with check (person_id = (select auth.uid()));

revoke all on app.policy_acceptance from public, anon, authenticated, service_role;
revoke all on app.account_deletion_log from public, anon, authenticated, service_role;
revoke all on app.recovery_link_use from public, anon, authenticated, service_role;
revoke all on private.job_run_log from public, anon, authenticated, service_role;

grant select on app.policy_acceptance to authenticated;
grant insert (person_id, policy_version, terms_version, accepted_at, channel)
  on app.policy_acceptance to authenticated;

-- ---------------------------------------------------------------------------------------
-- The live session inside the transaction (NFR14.15, security-design §1)
-- ---------------------------------------------------------------------------------------
-- Called in the command that opens the transaction, with the session and the person of the
-- access token as parameters. Without the row (signed out, password changed, account deleted,
-- revoked after 30 idle days) or past its not_after, it raises SESSION_REVOKED and the whole
-- transaction rolls back. Executable only by app_server, the role that opens the transactions;
-- the privilege is checked when the command starts, before set_config('role') takes effect
-- (plan adjustment 5, proved by tests/integration/u7/functions.test.ts).
create or replace function private.assert_live_session(p_session_id uuid, p_person_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_session_id is null or p_person_id is null or not exists (
    select 1
    from auth.sessions s
    where s.id = p_session_id
      and s.user_id = p_person_id
      and (s.not_after is null or s.not_after > now())
  ) then
    raise exception 'SESSION_REVOKED' using errcode = 'P0401';
  end if;
  return true;
end;
$$;

revoke all on function private.assert_live_session(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function private.assert_live_session(uuid, uuid) to app_server;

-- ---------------------------------------------------------------------------------------
-- All-or-nothing account deletion (NFR3.31, NFR7.17, NFR9.30, security-design §6)
-- ---------------------------------------------------------------------------------------
-- First command of the deletion: locks the caller's row in auth.users. A second simultaneous
-- request waits here; when the first commits, the row is gone and this answers false
-- ("conta já excluída", BR21.18).
create or replace function app.lock_my_account()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := (select auth.uid());
begin
  if v_person is null then
    raise exception 'lock_my_account: no caller' using errcode = '42501';
  end if;
  perform 1 from auth.users u where u.id = v_person for update;
  return found;
end;
$$;

-- Last step of the deletion, after the reactions to AccountDeleted ran in the same transaction
-- (the Organizers reaction marks it with app.account_deleting). In order: the acceptances and
-- the profile, the deletion log entry, then the person in auth.users, which takes along, by
-- cascade, auth.identities, auth.sessions (and with them auth.refresh_tokens) and the factors.
create or replace function app.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := (select auth.uid());
begin
  if v_person is null then
    raise exception 'delete_my_account: no caller' using errcode = '42501';
  end if;
  if coalesce(current_setting('app.account_deleting', true), '') <> 'on' then
    raise exception 'delete_my_account: AccountDeleted was not published' using errcode = '42501';
  end if;

  delete from app.policy_acceptance a where a.person_id = v_person;
  delete from app.user_profile p where p.person_id = v_person;
  insert into app.account_deletion_log as l (person_id, deleted_at)
  values (v_person, now())
  on conflict (person_id) do update set deleted_at = excluded.deleted_at;
  delete from auth.users u where u.id = v_person;
end;
$$;

-- "Não quero criar a conta" (BR21.24, NFR3.32): removes the caller from auth.users only while she
-- has no profile. Answers whether a row was removed.
create or replace function app.delete_my_unactivated_account()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := (select auth.uid());
begin
  if v_person is null then
    raise exception 'delete_my_unactivated_account: no caller' using errcode = '42501';
  end if;
  if exists (select 1 from app.user_profile p where p.person_id = v_person) then
    raise exception 'delete_my_unactivated_account: the caller has a profile' using errcode = '42501';
  end if;
  delete from auth.users u where u.id = v_person;
  return found;
end;
$$;

revoke all on function app.lock_my_account() from public, anon, service_role, app_server;
revoke all on function app.delete_my_account() from public, anon, service_role, app_server;
revoke all on function app.delete_my_unactivated_account() from public, anon, service_role, app_server;
grant execute on function app.lock_my_account() to authenticated;
grant execute on function app.delete_my_account() to authenticated;
grant execute on function app.delete_my_unactivated_account() to authenticated;

-- ---------------------------------------------------------------------------------------
-- Marker of used recovery links (BR21.10, security-design §5, plan adjustment 3)
-- ---------------------------------------------------------------------------------------
-- The argument is the server's HMAC of the token hash: neither the token nor a person is stored.
create or replace function app.mark_recovery_link_used(p_token_hash_hmac text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_token_hash_hmac is null or p_token_hash_hmac !~ '^[0-9a-f]{64}$' then
    raise exception 'mark_recovery_link_used: invalid hash' using errcode = '22023';
  end if;
  insert into app.recovery_link_use (token_hash_hmac, used_at)
  values (p_token_hash_hmac, now())
  on conflict (token_hash_hmac) do nothing;
end;
$$;

create or replace function app.recovery_link_was_used(p_token_hash_hmac text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from app.recovery_link_use r where r.token_hash_hmac = p_token_hash_hmac
  );
$$;

revoke all on function app.mark_recovery_link_used(text) from public, anon, authenticated, service_role;
revoke all on function app.recovery_link_was_used(text) from public, anon, authenticated, service_role;
-- app_server reaches these two functions through withServerCall; the schema usage gives it no
-- privilege on any table of `app`.
grant usage on schema app to app_server;
grant execute on function app.mark_recovery_link_used(text) to app_server;
grant execute on function app.recovery_link_was_used(text) to app_server;

-- ---------------------------------------------------------------------------------------
-- Catalog check: only app.user_profile references auth.users (security-design §6)
-- ---------------------------------------------------------------------------------------
-- The tables outside the auth schema whose foreign keys point to auth.users. The integration
-- tests call it on every run; this migration fails when the answer is not exactly user_profile.
create or replace function private.auth_users_references()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select distinct c.conrelid::regclass::text
  from pg_catalog.pg_constraint c
  join pg_catalog.pg_class r on r.oid = c.conrelid
  join pg_catalog.pg_namespace n on n.oid = r.relnamespace
  where c.contype = 'f'
    and c.confrelid = 'auth.users'::regclass
    and n.nspname <> 'auth'
  order by 1;
$$;

revoke all on function private.auth_users_references() from public, anon, authenticated, service_role, app_server;

do $$
declare
  v_refs text[];
begin
  select coalesce(array_agg(r), '{}') into v_refs from private.auth_users_references() r;
  if v_refs <> array['app.user_profile'] then
    raise exception 'only app.user_profile may reference auth.users, found: %', v_refs;
  end if;
end
$$;

-- ---------------------------------------------------------------------------------------
-- Scheduled jobs (pg_cron, UTC). Each run writes one row in private.job_run_log; a failure is
-- recorded with ok = false and its partial work is rolled back (observability-design).
-- ---------------------------------------------------------------------------------------
-- BR21.12, NFR14.8: sessions without renewal for 30 days, cookie or not (06:15 UTC).
create or replace function private.revoke_idle_sessions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_removed integer := 0;
begin
  begin
    delete from auth.sessions s
    where coalesce(s.refreshed_at at time zone 'UTC', s.updated_at, s.created_at)
          < now() - interval '30 days';
    get diagnostics v_removed = row_count;
  exception when others then
    insert into private.job_run_log (job, removed, pending, ok) values ('revoke_idle_sessions', 0, 0, false);
    return 0;
  end;
  insert into private.job_run_log (job, removed, pending, ok) values ('revoke_idle_sessions', v_removed, 0, true);
  return v_removed;
end;
$$;

-- BR21.24, NFR3.32: up to p_limit people in auth.users created more than 7 days ago and still
-- without a profile (06:30 UTC). `pending` is how many still wait after this run.
create or replace function private.cleanup_unactivated_users(p_limit integer default 500)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_removed integer := 0;
  v_pending integer := 0;
begin
  begin
    delete from auth.users u
    where u.id in (
      select c.id
      from auth.users c
      where c.created_at < now() - interval '7 days'
        and not exists (select 1 from app.user_profile p where p.person_id = c.id)
      order by c.created_at
      limit greatest(p_limit, 0)
    );
    get diagnostics v_removed = row_count;
    select count(*) into v_pending
    from auth.users c
    where c.created_at < now() - interval '7 days'
      and not exists (select 1 from app.user_profile p where p.person_id = c.id);
  exception when others then
    insert into private.job_run_log (job, removed, pending, ok) values ('cleanup_unactivated_users', 0, 0, false);
    return 0;
  end;
  insert into private.job_run_log (job, removed, pending, ok)
  values ('cleanup_unactivated_users', v_removed, v_pending, true);
  return v_removed;
end;
$$;

-- NFR12.3: deletion log entries older than 35 days, the backup retention (06:45 UTC).
create or replace function private.purge_deletion_log()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_removed integer := 0;
begin
  begin
    delete from app.account_deletion_log l where l.deleted_at < now() - interval '35 days';
    get diagnostics v_removed = row_count;
  exception when others then
    insert into private.job_run_log (job, removed, pending, ok) values ('purge_deletion_log', 0, 0, false);
    return 0;
  end;
  insert into private.job_run_log (job, removed, pending, ok) values ('purge_deletion_log', v_removed, 0, true);
  return v_removed;
end;
$$;

-- NFR9.33, BR21.10: used-link markers older than 2 days (07:00 UTC).
create or replace function private.purge_recovery_link_use()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_removed integer := 0;
begin
  begin
    delete from app.recovery_link_use r where r.used_at < now() - interval '2 days';
    get diagnostics v_removed = row_count;
  exception when others then
    insert into private.job_run_log (job, removed, pending, ok) values ('purge_recovery_link_use', 0, 0, false);
    return 0;
  end;
  insert into private.job_run_log (job, removed, pending, ok) values ('purge_recovery_link_use', v_removed, 0, true);
  return v_removed;
end;
$$;

revoke all on function private.revoke_idle_sessions() from public, anon, authenticated, service_role, app_server;
revoke all on function private.cleanup_unactivated_users(integer) from public, anon, authenticated, service_role, app_server;
revoke all on function private.purge_deletion_log() from public, anon, authenticated, service_role, app_server;
revoke all on function private.purge_recovery_link_use() from public, anon, authenticated, service_role, app_server;

create extension if not exists pg_cron with schema extensions;

select cron.schedule('revoke_idle_sessions', '15 6 * * *', 'select private.revoke_idle_sessions()');
select cron.schedule('cleanup_unactivated_users', '30 6 * * *', 'select private.cleanup_unactivated_users()');
select cron.schedule('purge_deletion_log', '45 6 * * *', 'select private.purge_deletion_log()');
select cron.schedule('purge_recovery_link_use', '0 7 * * *', 'select private.purge_recovery_link_use()');
