-- U3 organizers security migration (hand-written). Sources: construction/u3-organizers/
-- nfr-design/security-design.md, infrastructure-specification.md and the adjustments 1–5 of the
-- code generation plan.
--
-- * membership: steps 2–4 of the four-step migration (step 1, the columns, is the generated
--   20261129205737_u3_organizers.sql): fill display_name, the trigger that copies the name on an
--   insert without one, then the `active` / `ended` restrictions. And the unique active owner.
-- * invitation: Row Level Security enabled and forced, its policies and column privileges, and
--   the 7-day limit of expires_at.
-- * The restricted paths app.* (SECURITY DEFINER, empty search_path, executable by
--   `authenticated` only): each one checks the caller by itself, because its owner (the migration
--   role) bypasses Row Level Security, like app.is_active_member. A refusal raises an error, which
--   rolls the caller's transaction back (NFR3.13).
-- * private.invite_quota and the two private.* functions of the path without a person
--   (executable by app_server only).

-- ---------------------------------------------------------------------------------------
-- membership, step 2: names of the existing active memberships, copied from the profile
-- ---------------------------------------------------------------------------------------
update app.membership m
   set display_name = p.display_name
  from app.user_profile p
 where p.person_id = m.person_id
   and m.status = 'active'
   and m.display_name is null;

-- U1 and U2 never end a membership, so no ended row exists in homologação or produção. Should
-- one exist, it keeps no personal data either (NFR7.9).
update app.membership
   set person_id = null,
       display_name = null,
       last_used_at = null,
       ended_at = coalesce(ended_at, now())
 where status = 'ended';

-- ---------------------------------------------------------------------------------------
-- membership, step 3: an insert without a name copies it from the profile, so the code of
-- U1 (activation) keeps working between the migration and the publication
-- ---------------------------------------------------------------------------------------
create or replace function app.copy_membership_display_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'active' and new.display_name is null and new.person_id is not null then
    select p.display_name into new.display_name
    from app.user_profile p
    where p.person_id = new.person_id;
  end if;
  return new;
end;
$$;

revoke all on function app.copy_membership_display_name() from public, anon, authenticated, service_role;

create trigger membership_copy_display_name
  before insert on app.membership
  for each row execute function app.copy_membership_display_name();

-- ---------------------------------------------------------------------------------------
-- membership, step 4: the restrictions (entities.md, NFR7.9)
-- ---------------------------------------------------------------------------------------
alter table app.membership
  add constraint membership_display_name_length
    check (display_name is null or char_length(display_name) between 1 and 60),
  add constraint membership_active_has_person
    check (status <> 'active' or (person_id is not null and display_name is not null and ended_at is null)),
  add constraint membership_ended_without_person
    check (status <> 'ended' or (person_id is null and display_name is null and last_used_at is null and ended_at is not null));

-- An organizer with active memberships has exactly one active owner (NFR9.14).
create unique index membership_one_active_owner
  on app.membership (organizer_id)
  where role = 'owner' and status = 'active';

-- ---------------------------------------------------------------------------------------
-- invitation (NFR3.12)
-- ---------------------------------------------------------------------------------------
-- A link is valid for 7 days after the last sending (FR6.2, plan adjustment 5).
alter table app.invitation
  add constraint invitation_expires_within_7_days
    check (expires_at > sent_at and expires_at <= sent_at + interval '7 days');

alter table app.invitation enable row level security;
alter table app.invitation force row level security;

-- Active members read the pending invitations of their organizer (T12).
create policy invitation_select on app.invitation
  for select to authenticated
  using (app.is_active_member(organizer_id));

-- Active members invite, only into a shared organizer and only in their own name (BR9.4, BR10.1).
create policy invitation_insert on app.invitation
  for insert to authenticated
  with check (
    app.is_active_member(organizer_id)
    and exists (
      select 1 from app.organizer o
      where o.id = invitation.organizer_id and o.kind = 'shared'
    )
    and exists (
      select 1 from app.membership m
      where m.id = invitation.invited_by_membership_id
        and m.organizer_id = invitation.organizer_id
        and m.person_id = (select auth.uid())
        and m.status = 'active'
    )
  );

-- Resending renews the code and the dates (BR10.2); column privileges limit it to them.
create policy invitation_update on app.invitation
  for update to authenticated
  using (app.is_active_member(organizer_id))
  with check (app.is_active_member(organizer_id));

-- Cancelling and the cleanup of expired invitations (BR10.3, BR10.8).
create policy invitation_delete on app.invitation
  for delete to authenticated
  using (app.is_active_member(organizer_id));

revoke all on app.invitation from public, anon, authenticated, service_role;
grant select, insert, delete on app.invitation to authenticated;
grant update (token_hash, sent_at, expires_at) on app.invitation to authenticated;

-- ---------------------------------------------------------------------------------------
-- Restricted paths (security-design.md, "Caminhos restritos")
-- ---------------------------------------------------------------------------------------

-- BR9.1: a shared organizer with the caller as owner, named from her profile, made the last used.
create or replace function app.create_shared_organizer(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := (select auth.uid());
  v_name text := btrim(coalesce(p_name, ''));
  v_display_name text;
  v_organizer uuid := gen_random_uuid();
begin
  select p.display_name into v_display_name
  from app.user_profile p
  where p.person_id = v_person and p.activated_at is not null;
  if v_person is null or v_display_name is null then
    raise exception 'create_shared_organizer: the caller is not an active person'
      using errcode = '42501';
  end if;
  if char_length(v_name) not between 1 and 60 then
    raise exception 'create_shared_organizer: invalid name' using errcode = '22023';
  end if;

  insert into app.organizer (id, name, kind) values (v_organizer, v_name, 'shared');
  insert into app.membership (organizer_id, person_id, display_name, role, status, last_used_at)
  values (v_organizer, v_person, v_display_name, 'owner', 'active', now());
  return v_organizer;
end;
$$;

-- BR10.1, NFR7.8: whether the email is the verified email of an active member. Only yes or no,
-- and only to an active member of the organizer.
create or replace function app.is_member_email(p_organizer_id uuid, p_email text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.is_active_member(p_organizer_id) then
    raise exception 'is_member_email: the caller is not an active member' using errcode = '42501';
  end if;
  return exists (
    select 1
    from app.membership m
    join app.user_profile p on p.person_id = m.person_id
    where m.organizer_id = p_organizer_id
      and m.status = 'active'
      and p.email = lower(btrim(coalesce(p_email, '')))
  );
end;
$$;

-- BR10.4, BR10.5, BR10.8: accepts the invitation of the code hash for the caller, whose activated
-- profile must have the invited email. Answers {outcome, organizerId?, invitedEmail?}:
--   accepted / already_member: the invitation is deleted and the organizer returned;
--   other_email: the invitation stays pending; its email is returned for the notice;
--   expired: the expired invitations of that organizer are deleted;
--   not_found: no such pending invitation (cancelled, accepted, replaced or made up).
-- Two accepts at once: the row lock makes the second one find nothing (NFR9.14).
create or replace function app.accept_invitation(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := (select auth.uid());
  v_email text;
  v_display_name text;
  v_invitation app.invitation%rowtype;
  v_inserted uuid;
begin
  select p.email, p.display_name into v_email, v_display_name
  from app.user_profile p
  where p.person_id = v_person and p.activated_at is not null;
  if v_person is null or v_email is null then
    raise exception 'accept_invitation: the caller is not an active person' using errcode = '42501';
  end if;

  select * into v_invitation
  from app.invitation i
  where i.token_hash = p_token_hash
  for update;
  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  if v_invitation.expires_at <= now() then
    delete from app.invitation i
    where i.organizer_id = v_invitation.organizer_id and i.expires_at <= now();
    return jsonb_build_object('outcome', 'expired');
  end if;

  if v_invitation.invited_email <> v_email then
    return jsonb_build_object('outcome', 'other_email', 'invitedEmail', v_invitation.invited_email);
  end if;

  insert into app.membership (organizer_id, person_id, display_name, role, status, last_used_at)
  values (v_invitation.organizer_id, v_person, v_display_name, 'member', 'active', now())
  on conflict (organizer_id, person_id) where status = 'active' do nothing
  returning id into v_inserted;

  delete from app.invitation i where i.id = v_invitation.id;

  return jsonb_build_object(
    'outcome', case when v_inserted is null then 'already_member' else 'accepted' end,
    'organizerId', v_invitation.organizer_id
  );
end;
$$;

-- BR11.2–BR11.4: ends a membership. `left` and `account-deleted`: the caller's own, when she is
-- not the owner (`left` only in a shared organizer). `removed`: the active owner of a shared
-- organizer ends another member's. The person, the name and the last use are cleared. A
-- membership already ended is left as it is and the answer is false (NFR9.14).
create or replace function app.end_membership(p_membership_id uuid, p_reason text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := (select auth.uid());
  v_target app.membership%rowtype;
  v_kind text;
begin
  if v_person is null then
    raise exception 'end_membership: no caller' using errcode = '42501';
  end if;
  if p_reason is null or p_reason not in ('left', 'removed', 'account-deleted') then
    raise exception 'end_membership: invalid reason' using errcode = '22023';
  end if;

  select * into v_target
  from app.membership m
  where m.id = p_membership_id
  for update;
  if not found then
    raise exception 'end_membership: no such membership' using errcode = '42501';
  end if;
  if v_target.status = 'ended' then
    return false;
  end if;

  select o.kind into v_kind from app.organizer o where o.id = v_target.organizer_id;

  if p_reason = 'removed' then
    if v_kind <> 'shared'
       or v_target.person_id = v_person
       or not exists (
         select 1 from app.membership m
         where m.organizer_id = v_target.organizer_id
           and m.person_id = v_person
           and m.role = 'owner'
           and m.status = 'active'
       ) then
      raise exception 'end_membership: only the owner removes another member'
        using errcode = '42501';
    end if;
  else
    if v_target.person_id <> v_person or v_target.role = 'owner' then
      raise exception 'end_membership: only a member who is not the owner leaves'
        using errcode = '42501';
    end if;
    if p_reason = 'left' and v_kind <> 'shared' then
      raise exception 'end_membership: the personal organizer is not left' using errcode = '42501';
    end if;
  end if;

  update app.membership m
     set status = 'ended',
         ended_at = now(),
         person_id = null,
         display_name = null,
         last_used_at = null
   where m.id = v_target.id;
  return true;
end;
$$;

-- BR12.2: the active owner hands the organizer to the oldest active member. The owner is
-- demoted first and the new owner promoted next, so the unique active owner index never sees
-- two owners (plan adjustment 3). Answers the new owner's membership, or null when alone.
create or replace function app.transfer_ownership_on_exit(p_organizer_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := (select auth.uid());
  v_owner uuid;
  v_next uuid;
begin
  select m.id into v_owner
  from app.membership m
  where m.organizer_id = p_organizer_id
    and m.person_id = v_person
    and m.role = 'owner'
    and m.status = 'active'
  for update;
  if v_person is null or v_owner is null then
    raise exception 'transfer_ownership_on_exit: the caller is not the active owner'
      using errcode = '42501';
  end if;

  select m.id into v_next
  from app.membership m
  where m.organizer_id = p_organizer_id
    and m.status = 'active'
    and m.id <> v_owner
  order by m.joined_at, m.id
  limit 1
  for update;
  if v_next is null then
    return null;
  end if;

  update app.membership m set role = 'member' where m.id = v_owner;
  update app.membership m set role = 'owner' where m.id = v_next;
  return v_next;
end;
$$;

-- BR12.1: the active owner deletes a shared organizer (never the personal one, plan adjustment
-- 2): invitations, memberships and the organizer. Publish OrganizerDeleted before calling it,
-- while the caller is still the active owner. Transactions left over make it fail whole.
create or replace function app.delete_organizer(p_organizer_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from app.organizer o
    join app.membership m on m.organizer_id = o.id
    where o.id = p_organizer_id
      and o.kind = 'shared'
      and m.person_id = (select auth.uid())
      and m.role = 'owner'
      and m.status = 'active'
  ) then
    raise exception 'delete_organizer: the caller is not the active owner of a shared organizer'
      using errcode = '42501';
  end if;

  delete from app.invitation i where i.organizer_id = p_organizer_id;
  delete from app.membership m where m.organizer_id = p_organizer_id;
  delete from app.organizer o where o.id = p_organizer_id;
end;
$$;

-- BR12.2: on account deletion, an organizer whose only active participant is the caller (the
-- personal one, or a shared one without other members) is deleted like in BR12.1. Only inside
-- the reaction to AccountDeleted, which sets `app.account_deleting` for its own transaction
-- (plan adjustment 2).
create or replace function app.delete_sole_organizer_on_account_deletion(p_organizer_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := (select auth.uid());
begin
  if coalesce(current_setting('app.account_deleting', true), '') <> 'on' then
    raise exception 'delete_sole_organizer_on_account_deletion: not deleting an account'
      using errcode = '42501';
  end if;
  if v_person is null
     or not exists (
       select 1 from app.membership m
       where m.organizer_id = p_organizer_id and m.person_id = v_person and m.status = 'active'
     )
     or exists (
       select 1 from app.membership m
       where m.organizer_id = p_organizer_id
         and m.status = 'active'
         and m.person_id <> v_person
     ) then
    raise exception 'delete_sole_organizer_on_account_deletion: not the only active participant'
      using errcode = '42501';
  end if;

  delete from app.invitation i where i.organizer_id = p_organizer_id;
  delete from app.membership m where m.organizer_id = p_organizer_id;
  delete from app.organizer o where o.id = p_organizer_id;
end;
$$;

-- BR10.8: the pending invitations to the caller's own email, in every organizer.
create or replace function app.delete_my_pending_invitations()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_count integer;
begin
  select p.email into v_email from app.user_profile p where p.person_id = (select auth.uid());
  if v_email is null then
    raise exception 'delete_my_pending_invitations: the caller has no profile'
      using errcode = '42501';
  end if;
  delete from app.invitation i where i.invited_email = v_email;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function app.create_shared_organizer(text) from public, anon, service_role;
revoke all on function app.is_member_email(uuid, text) from public, anon, service_role;
revoke all on function app.accept_invitation(text) from public, anon, service_role;
revoke all on function app.end_membership(uuid, text) from public, anon, service_role;
revoke all on function app.transfer_ownership_on_exit(uuid) from public, anon, service_role;
revoke all on function app.delete_organizer(uuid) from public, anon, service_role;
revoke all on function app.delete_sole_organizer_on_account_deletion(uuid) from public, anon, service_role;
revoke all on function app.delete_my_pending_invitations() from public, anon, service_role;

grant execute on function app.create_shared_organizer(text) to authenticated;
grant execute on function app.is_member_email(uuid, text) to authenticated;
grant execute on function app.accept_invitation(text) to authenticated;
grant execute on function app.end_membership(uuid, text) to authenticated;
grant execute on function app.transfer_ownership_on_exit(uuid) to authenticated;
grant execute on function app.delete_organizer(uuid) to authenticated;
grant execute on function app.delete_sole_organizer_on_account_deletion(uuid) to authenticated;
grant execute on function app.delete_my_pending_invitations() to authenticated;

-- ---------------------------------------------------------------------------------------
-- private: invitation sending counters (NFR3.16, plan adjustment 1)
-- ---------------------------------------------------------------------------------------
-- No personal data: `key_hash` is an HMAC computed by the server (of the person, or of the
-- organizer and invited email), or the constant 'app' for the application ceiling. Windows:
-- 24 h for `person` and `app`, 10 min for `invitation`. The `app` row of the day is the daily
-- count of invitation emails (observability-design.md).
create table private.invite_quota (
  key_hash text not null,
  kind text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  constraint invite_quota_pkey primary key (kind, key_hash, window_start),
  constraint invite_quota_kind_valid check (kind in ('person', 'invitation', 'app')),
  constraint invite_quota_count_non_negative check (count >= 0),
  constraint invite_quota_key_length check (char_length(key_hash) between 1 and 128)
);

alter table private.invite_quota enable row level security;
alter table private.invite_quota force row level security;
revoke all on private.invite_quota from public, anon, authenticated, service_role;

-- BR10.9: takes one sending from the person's counter (10 per 24 h), the invitation's (1 per
-- 10 min) and the application's (100 per day), only when all three still fit; a refused request
-- consumes nothing. The three rows are locked in a fixed order, so simultaneous requests queue
-- and never exceed a limit. Counters of ended windows are deleted, at most 100 per call.
create or replace function private.take_invite_quota(p_person_key text, p_invitation_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_day timestamptz := to_timestamp(floor(extract(epoch from v_now) / 86400) * 86400);
  v_ten timestamptz := to_timestamp(floor(extract(epoch from v_now) / 600) * 600);
  v_app integer;
  v_invitation integer;
  v_person integer;
begin
  if p_person_key is null or p_invitation_key is null
     or char_length(p_person_key) not between 1 and 128
     or char_length(p_invitation_key) not between 1 and 128 then
    raise exception 'take_invite_quota: invalid key' using errcode = '22023';
  end if;

  insert into private.invite_quota (key_hash, kind, window_start, count)
  values ('app', 'app', v_day, 0),
         (p_invitation_key, 'invitation', v_ten, 0),
         (p_person_key, 'person', v_day, 0)
  on conflict do nothing;

  select q.count into v_app from private.invite_quota q
  where q.kind = 'app' and q.key_hash = 'app' and q.window_start = v_day
  for update;
  select q.count into v_invitation from private.invite_quota q
  where q.kind = 'invitation' and q.key_hash = p_invitation_key and q.window_start = v_ten
  for update;
  select q.count into v_person from private.invite_quota q
  where q.kind = 'person' and q.key_hash = p_person_key and q.window_start = v_day
  for update;

  if v_app >= 100 or v_invitation >= 1 or v_person >= 10 then
    return false;
  end if;

  update private.invite_quota q
     set count = q.count + 1
   where (q.kind = 'app' and q.key_hash = 'app' and q.window_start = v_day)
      or (q.kind = 'invitation' and q.key_hash = p_invitation_key and q.window_start = v_ten)
      or (q.kind = 'person' and q.key_hash = p_person_key and q.window_start = v_day);

  delete from private.invite_quota
  where ctid in (
    select q.ctid from private.invite_quota q
    where (q.kind = 'invitation' and q.window_start < v_ten)
       or (q.kind in ('person', 'app') and q.window_start < v_day)
    limit 100
  );

  return true;
end;
$$;

-- BR10.4, BR10.6: the sign-in screen before a session. Writes nothing. Answers only the state
-- (valid, expired or not_found), the organizer's name and the inviter's name; never the email.
create or replace function private.invitation_preview(p_token_hash text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_expires_at timestamptz;
  v_organizer_name text;
  v_inviter_name text;
begin
  select i.expires_at, o.name, m.display_name
    into v_expires_at, v_organizer_name, v_inviter_name
  from app.invitation i
  join app.organizer o on o.id = i.organizer_id
  left join app.membership m on m.id = i.invited_by_membership_id
  where i.token_hash = p_token_hash;
  if not found then
    return jsonb_build_object('state', 'not_found');
  end if;
  if v_expires_at <= now() then
    return jsonb_build_object('state', 'expired');
  end if;
  return jsonb_build_object(
    'state', 'valid',
    'organizerName', v_organizer_name,
    'inviterName', v_inviter_name
  );
end;
$$;

revoke all on function private.take_invite_quota(text, text) from public, anon, authenticated, service_role;
revoke all on function private.invitation_preview(text) from public, anon, authenticated, service_role;
grant execute on function private.take_invite_quota(text, text) to app_server;
grant execute on function private.invitation_preview(text) to app_server;
