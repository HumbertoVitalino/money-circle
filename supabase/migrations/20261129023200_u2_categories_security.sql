-- U2 categories security migration (hand-written). Source: construction/u2-categories/
-- nfr-design/security-design.md.
--
-- * Column privilege: a person can change only the name and the archiving of a category
--   (NFR3.9). No DELETE privilege and no delete policy for `authenticated`.
-- * `category_update` policy: active members only, and the default "Outras" of each kind is
--   fixed (NFR3.9–NFR3.11, BR6.8).
-- * `app.delete_organizer_categories`: the only way categories are deleted, used by the
--   OrganizerDeleted cleanup (BR8.3).
-- * The category foreign key of a transaction becomes deferrable, so that cleanup can delete
--   the categories before the transactions of the organizer are deleted.

-- ---------------------------------------------------------------------------------------
-- Changes a member may make
-- ---------------------------------------------------------------------------------------
grant update (name, archived_at) on app.category to authenticated;

-- A row barred by `using` is not changed and raises no error: the repository reads "zero rows"
-- as a refusal.
create policy category_update on app.category
  for update to authenticated
  using (app.is_active_member(organizer_id) and not (is_default and name = 'Outras'))
  with check (app.is_active_member(organizer_id));

-- ---------------------------------------------------------------------------------------
-- Category foreign key of a transaction: checked immediately, unless the cleanup defers it
-- ---------------------------------------------------------------------------------------
alter table app.transaction
  alter constraint transaction_category_same_organizer_fk deferrable initially immediate;

-- ---------------------------------------------------------------------------------------
-- Cleanup of OrganizerDeleted
-- ---------------------------------------------------------------------------------------
-- ORDER REQUIRED FROM THE PUBLISHER (Organizers, U3; account deletion, U7): publish
-- OrganizerDeleted while the caller is still an active owner, before deleting the memberships
-- and the organizer.
--
-- SECURITY DEFINER: it checks the caller by itself, and relies on its owner (the migration
-- role) bypassing Row Level Security, like app.is_active_member. The deferral of the foreign
-- key holds until the end of the caller's transaction: the Ledger subscriber (U4) deletes the
-- transactions after this one, and any transaction left over fails the commit.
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

  set constraints app.transaction_category_same_organizer_fk deferred;

  delete from app.category c where c.organizer_id = p_organizer_id;
end;
$$;

revoke all on function app.delete_organizer_categories(uuid) from public, anon, service_role;
grant execute on function app.delete_organizer_categories(uuid) to authenticated;
