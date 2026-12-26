import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asAnonymousAuthenticated,
  asPerson,
  expectDbError,
  SQLSTATE,
} from "../support/db";
import {
  arrangeInvitation,
  arrangeMember,
  arrangeNamedPerson,
  arrangeShared,
  newInviteCode,
  type NamedPerson,
  type SharedOrganizer,
} from "../support/organizers";

// NFR3.12, NFR3.14, BR13.1, BR13.2: organizer, membership and invitation, read, inserted, changed
// and deleted by a non-member (Beto) and by a member without the role (Caio), against the local
// Supabase. Ana owns the shared organizer "Casa".
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;
let beto: NamedPerson;
let caio: NamedPerson;
let casa: SharedOrganizer;
let caioMembershipId: string;
let invitationId: string;

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
  beto = await arrangeNamedPerson(appServer, admin, "b", "Beto");
  caio = await arrangeNamedPerson(appServer, admin, "c", "Caio");
  casa = await arrangeShared(appServer, ana, "Casa");
  caioMembershipId = await arrangeMember(admin, casa.organizerId, caio);
  ({ invitationId } = await arrangeInvitation(admin, {
    organizerId: casa.organizerId,
    invitedByMembershipId: casa.ownerMembershipId,
    email: `convidada-${randomUUID()}@teste.local`,
  }));
});

const invitationRow = (organizerId: string, invitedBy: string) => {
  const { tokenHash } = newInviteCode();
  return { organizerId, invitedBy, tokenHash, email: `x-${randomUUID()}@teste.local` };
};

async function invitationsOfCasa() {
  return admin`select id, invited_email, token_hash, sent_at, expires_at from app.invitation
               where organizer_id = ${casa.organizerId} order by id`;
}

async function membershipsOfCasa() {
  return admin`select id, person_id, display_name, role, status, last_used_at from app.membership
               where organizer_id = ${casa.organizerId} order by id`;
}

describe("a person who is not a member (BR13.1)", () => {
  it("reads nothing of the organizer, its memberships and its invitations", async () => {
    await asPerson(appServer, beto.id, async (tx) => {
      expect(await tx`select 1 from app.organizer where id = ${casa.organizerId}`).toHaveLength(0);
      expect(
        await tx`select 1 from app.membership where organizer_id = ${casa.organizerId}`,
      ).toHaveLength(0);
      expect(
        await tx`select 1 from app.invitation where organizer_id = ${casa.organizerId}`,
      ).toHaveLength(0);
      expect(await tx`select 1 from app.invitation`).toHaveLength(0);
    });
  });

  it("cannot insert a shared organizer, a membership or an invitation", async () => {
    await expectDbError(
      asPerson(
        appServer,
        beto.id,
        (tx) => tx`insert into app.organizer (name, kind) values ('Invasão', 'shared')`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(
      asPerson(
        appServer,
        beto.id,
        (tx) =>
          tx`insert into app.membership (organizer_id, person_id, role, status)
             values (${casa.organizerId}, ${beto.id}, 'member', 'active')`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    const row = invitationRow(casa.organizerId, beto.space.membershipId);
    await expectDbError(
      asPerson(
        appServer,
        beto.id,
        (tx) =>
          tx`insert into app.invitation (organizer_id, invited_email, invited_by_membership_id, token_hash, expires_at)
             values (${row.organizerId}, ${row.email}, ${row.invitedBy}, ${row.tokenHash}, now() + interval '7 days')`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    const asAna = invitationRow(casa.organizerId, casa.ownerMembershipId);
    await expectDbError(
      asPerson(
        appServer,
        beto.id,
        (tx) =>
          tx`insert into app.invitation (organizer_id, invited_email, invited_by_membership_id, token_hash, expires_at)
             values (${asAna.organizerId}, ${asAna.email}, ${asAna.invitedBy}, ${asAna.tokenHash}, now() + interval '7 days')`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    expect(await invitationsOfCasa()).toHaveLength(1);
  });

  it("changes no row of the organizer, its memberships or its invitations", async () => {
    const memberships = await membershipsOfCasa();
    const invitations = await invitationsOfCasa();
    await asPerson(appServer, beto.id, async (tx) => {
      const usage = await tx`update app.membership set last_used_at = now()
                             where organizer_id = ${casa.organizerId}`;
      expect(usage.count).toBe(0);
      const renewed = await tx`update app.invitation set sent_at = now()
                               where organizer_id = ${casa.organizerId}`;
      expect(renewed.count).toBe(0);
      const deleted = await tx`delete from app.invitation where organizer_id = ${casa.organizerId}`;
      expect(deleted.count).toBe(0);
    });
    await expectDbError(
      asPerson(
        appServer,
        beto.id,
        (tx) => tx`update app.organizer set name = 'Invasão' where id = ${casa.organizerId}`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    expect(await membershipsOfCasa()).toEqual(memberships);
    expect(await invitationsOfCasa()).toEqual(invitations);
  });

  it.each(["organizer", "membership"])("cannot delete from %s", async (table) => {
    await expectDbError(
      asPerson(appServer, beto.id, (tx) =>
        tx.unsafe(
          `delete from app.${table} where ${table === "organizer" ? "id" : "organizer_id"} = $1`,
          [casa.organizerId],
        ),
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });
});

describe("a member without the owner role (BR11.1)", () => {
  it("cannot rename or delete the organizer", async () => {
    await expectDbError(
      asPerson(
        appServer,
        caio.id,
        (tx) => tx`update app.organizer set name = 'Minha' where id = ${casa.organizerId}`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(
      asPerson(
        appServer,
        caio.id,
        (tx) => tx`delete from app.organizer where id = ${casa.organizerId}`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it.each([
    ["role = 'owner'", "the role"],
    ["status = 'ended'", "the status"],
    ["person_id = null", "the person"],
    ["display_name = 'Outro'", "the name"],
    ["ended_at = now()", "the end"],
  ])("cannot change %s of a membership (%s)", async (assignment) => {
    await expectDbError(
      asPerson(appServer, caio.id, (tx) =>
        tx.unsafe(`update app.membership set ${assignment} where id = $1`, [caioMembershipId]),
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("changes neither the last use of the owner nor anything when deleting a membership", async () => {
    const before = await membershipsOfCasa();
    await asPerson(appServer, caio.id, async (tx) => {
      const usage = await tx`update app.membership set last_used_at = now()
                             where id = ${casa.ownerMembershipId}`;
      expect(usage.count).toBe(0);
    });
    await expectDbError(
      asPerson(
        appServer,
        caio.id,
        (tx) => tx`delete from app.membership where id = ${casa.ownerMembershipId}`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(
      asPerson(
        appServer,
        caio.id,
        (tx) =>
          tx`insert into app.membership (organizer_id, person_id, role, status)
             values (${casa.organizerId}, ${beto.id}, 'member', 'active')`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    expect(await membershipsOfCasa()).toEqual(before);
  });

  it("reads the members and the pending invitations of the organizer (T12)", async () => {
    await asPerson(appServer, caio.id, async (tx) => {
      const members =
        await tx`select id from app.membership where organizer_id = ${casa.organizerId}`;
      expect(members.map((r) => r.id).sort()).toEqual(
        [casa.ownerMembershipId, caioMembershipId].sort(),
      );
      const invitations =
        await tx`select id from app.invitation where organizer_id = ${casa.organizerId}`;
      expect(invitations.map((r) => r.id)).toEqual([invitationId]);
    });
  });

  it("cannot invite in someone else's name, nor change other columns of an invitation", async () => {
    const row = invitationRow(casa.organizerId, casa.ownerMembershipId);
    await expectDbError(
      asPerson(
        appServer,
        caio.id,
        (tx) =>
          tx`insert into app.invitation (organizer_id, invited_email, invited_by_membership_id, token_hash, expires_at)
             values (${row.organizerId}, ${row.email}, ${row.invitedBy}, ${row.tokenHash}, now() + interval '7 days')`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    for (const assignment of [
      "invited_email = 'outra@teste.local'",
      `organizer_id = '${randomUUID()}'`,
      `invited_by_membership_id = '${caioMembershipId}'`,
      "created_at = now()",
    ]) {
      await expectDbError(
        asPerson(appServer, caio.id, (tx) =>
          tx.unsafe(`update app.invitation set ${assignment} where id = $1`, [invitationId]),
        ),
        SQLSTATE.insufficientPrivilege,
      );
    }
  });

  it("invites, renews and cancels in her own name (BR10.1–BR10.3)", async () => {
    const row = invitationRow(casa.organizerId, caioMembershipId);
    await asPerson(appServer, caio.id, async (tx) => {
      const id = randomUUID();
      await tx`insert into app.invitation (id, organizer_id, invited_email, invited_by_membership_id, token_hash, expires_at)
               values (${id}, ${row.organizerId}, ${row.email}, ${row.invitedBy}, ${row.tokenHash}, now() + interval '7 days')`;
      const renewed = await tx`update app.invitation
                               set token_hash = ${newInviteCode().tokenHash}, sent_at = now(),
                                   expires_at = now() + interval '7 days'
                               where id = ${id}`;
      expect(renewed.count).toBe(1);
      const deleted = await tx`delete from app.invitation where id = ${id}`;
      expect(deleted.count).toBe(1);
    });
  });

  it("refuses an invitation to the personal organizer, even by its owner (BR9.4)", async () => {
    const row = invitationRow(ana.space.organizerId, ana.space.membershipId);
    await expectDbError(
      asPerson(
        appServer,
        ana.id,
        (tx) =>
          tx`insert into app.invitation (organizer_id, invited_email, invited_by_membership_id, token_hash, expires_at)
             values (${row.organizerId}, ${row.email}, ${row.invitedBy}, ${row.tokenHash}, now() + interval '7 days')`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });
});

describe("paths without a person", () => {
  it("a transaction without identity reads no invitation and writes none", async () => {
    const rows = await asAnonymousAuthenticated(
      appServer,
      (tx) => tx`select count(*)::int as count from app.invitation`,
    );
    expect(rows[0]?.count).toBe(0);
    const deleted = await asAnonymousAuthenticated(
      appServer,
      (tx) => tx`delete from app.invitation`,
    );
    expect(deleted.count).toBe(0);
    expect(await invitationsOfCasa()).toHaveLength(1);
  });

  it("app_server without switching role reads neither invitations nor the quota", async () => {
    await expectDbError(appServer`select 1 from app.invitation`, SQLSTATE.insufficientPrivilege);
    await expectDbError(
      appServer`select 1 from private.invite_quota`,
      SQLSTATE.insufficientPrivilege,
    );
  });
});

describe("catalog of the U3 migration", () => {
  it("forces Row Level Security on invitation and invite_quota", async () => {
    const rows = await admin<{ table: string; enabled: boolean; forced: boolean }[]>`
      select c.relname as table, c.relrowsecurity as enabled, c.relforcerowsecurity as forced
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where (n.nspname, c.relname) in (('app', 'invitation'), ('private', 'invite_quota'))
      order by c.relname`;
    expect(rows).toEqual([
      { table: "invitation", enabled: true, forced: true },
      { table: "invite_quota", enabled: true, forced: true },
    ]);
  });

  it("lets authenticated change only the code and the dates of an invitation", async () => {
    const columns = await admin<{ column: string }[]>`
      select attname as column from pg_attribute
      where attrelid = 'app.invitation'::regclass and attnum > 0 and not attisdropped
        and has_column_privilege('authenticated', attrelid, attname, 'update')
      order by attname`;
    expect(columns.map((row) => row.column)).toEqual(["expires_at", "sent_at", "token_hash"]);
    const [privileges] = await admin`
      select has_table_privilege('authenticated', 'app.invitation', 'delete') as invitation_delete,
             has_table_privilege('authenticated', 'app.membership', 'delete') as membership_delete,
             has_table_privilege('authenticated', 'app.organizer', 'delete') as organizer_delete,
             has_table_privilege('anon', 'app.invitation', 'select') as anon_select`;
    expect(privileges).toEqual({
      invitation_delete: true,
      membership_delete: false,
      organizer_delete: false,
      anon_select: false,
    });
  });
});
