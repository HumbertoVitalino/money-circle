import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asAnonymousAuthenticated,
  asPerson,
  createAuthUser,
  expectDbError,
  SQLSTATE,
  type TxSql,
} from "../support/db";
import {
  arrangeInvitation,
  arrangeMember,
  arrangeNamedPerson,
  arrangeShared,
  deleteTransactionsOf,
  type NamedPerson,
} from "../support/organizers";

// NFR3.13: every restricted function of U3 called as the owner, as a member, as a non-member and
// without a session (security-design.md, "Caminhos restritos"), against the local Supabase.
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;
let beto: NamedPerson;
let caio: NamedPerson;

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
  beto = await arrangeNamedPerson(appServer, admin, "b", "Beto");
  caio = await arrangeNamedPerson(appServer, admin, "c", "Caio");
});

/** A shared organizer of Ana with Caio as member; Beto is not a member. */
async function casaWithCaio() {
  const casa = await arrangeShared(appServer, ana, "Casa");
  const caioMembershipId = await arrangeMember(admin, casa.organizerId, caio);
  return { ...casa, caioMembershipId };
}

async function membership(id: string) {
  const [row] = await admin`select person_id, display_name, role, status, ended_at, last_used_at
                            from app.membership where id = ${id}`;
  return row;
}

const refused = (promise: Promise<unknown>) =>
  expectDbError(promise, SQLSTATE.insufficientPrivilege);
const asNobody = <T>(fn: (tx: TxSql) => Promise<T>) => asAnonymousAuthenticated(appServer, fn);

describe("app.create_shared_organizer (BR9.1)", () => {
  it("creates a shared organizer with the caller as owner, named from her profile", async () => {
    const organizerId = await asPerson(appServer, beto.id, async (tx) => {
      const [row] = await tx`select app.create_shared_organizer('  Viagem  ') as id`;
      return row!.id as string;
    });
    const [organizer] = await admin`select name, kind, personal_owner_id from app.organizer
                                    where id = ${organizerId}`;
    expect(organizer).toEqual({ name: "Viagem", kind: "shared", personal_owner_id: null });
    const rows =
      await admin`select person_id, display_name, role, status, last_used_at is not null as used
                             from app.membership where organizer_id = ${organizerId}`;
    expect(rows).toEqual([
      { person_id: beto.id, display_name: "Beto", role: "owner", status: "active", used: true },
    ]);
  });

  it("refuses an empty or too long name, and a caller without session", async () => {
    for (const name of ["   ", "x".repeat(61)]) {
      await expectDbError(
        asPerson(appServer, beto.id, (tx) => tx`select app.create_shared_organizer(${name})`),
        "22023",
      );
    }
    await refused(asNobody((tx) => tx`select app.create_shared_organizer('Casa')`));
  });

  it("refuses a person whose profile is not activated", async () => {
    const pending = await createAuthUser("p");
    await admin`insert into app.user_profile (person_id, display_name, email)
                values (${pending.id}, 'Pendente', ${pending.email})`;
    await refused(
      asPerson(appServer, pending.id, (tx) => tx`select app.create_shared_organizer('Casa')`),
    );
  });
});

describe("app.is_member_email (BR10.1, NFR7.8)", () => {
  it("answers only yes or no to an active member", async () => {
    const casa = await casaWithCaio();
    const ask = (personId: string, email: string) =>
      asPerson(appServer, personId, async (tx) => {
        const [row] = await tx`select app.is_member_email(${casa.organizerId}, ${email}) as answer`;
        return row!.answer as boolean;
      });
    expect(await ask(ana.id, ` ${caio.email.toUpperCase()} `)).toBe(true);
    expect(await ask(caio.id, ana.email)).toBe(true);
    expect(await ask(ana.id, beto.email)).toBe(false);
  });

  it("refuses a non-member and a caller without session", async () => {
    const casa = await casaWithCaio();
    await refused(
      asPerson(
        appServer,
        beto.id,
        (tx) => tx`select app.is_member_email(${casa.organizerId}, ${ana.email})`,
      ),
    );
    await refused(
      asNobody((tx) => tx`select app.is_member_email(${casa.organizerId}, ${ana.email})`),
    );
  });
});

describe("app.accept_invitation (BR10.4, BR10.5, NFR3.15)", () => {
  const accept = (personId: string, tokenHash: string) =>
    asPerson(appServer, personId, async (tx) => {
      const [row] = await tx`select app.accept_invitation(${tokenHash}) as result`;
      return row!.result as { outcome: string; organizerId?: string; invitedEmail?: string };
    });

  it("lets the invited person in, deletes the invitation and makes the organizer the last used", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    const invitation = await arrangeInvitation(admin, {
      organizerId: casa.organizerId,
      invitedByMembershipId: casa.ownerMembershipId,
      email: beto.email,
    });
    expect(await accept(beto.id, invitation.tokenHash)).toEqual({
      outcome: "accepted",
      organizerId: casa.organizerId,
    });
    const rows = await admin`select display_name, role, status, last_used_at is not null as used
                             from app.membership
                             where organizer_id = ${casa.organizerId} and person_id = ${beto.id}`;
    expect(rows).toEqual([{ display_name: "Beto", role: "member", status: "active", used: true }]);
    expect(
      await admin`select 1 from app.invitation where id = ${invitation.invitationId}`,
    ).toHaveLength(0);
    // The same code a second time is no longer valid.
    expect(await accept(beto.id, invitation.tokenHash)).toEqual({ outcome: "not_found" });
  });

  it("keeps the invitation for another email and tells which email it was for", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    const invitation = await arrangeInvitation(admin, {
      organizerId: casa.organizerId,
      invitedByMembershipId: casa.ownerMembershipId,
      email: beto.email,
    });
    expect(await accept(caio.id, invitation.tokenHash)).toEqual({
      outcome: "other_email",
      invitedEmail: beto.email,
    });
    expect(
      await admin`select 1 from app.membership where organizer_id = ${casa.organizerId} and person_id = ${caio.id}`,
    ).toHaveLength(0);
    expect(
      await admin`select 1 from app.invitation where id = ${invitation.invitationId}`,
    ).toHaveLength(1);
  });

  it("answers expired and deletes the expired invitations of the organizer (BR10.8)", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    const invitation = await arrangeInvitation(admin, {
      organizerId: casa.organizerId,
      invitedByMembershipId: casa.ownerMembershipId,
      email: beto.email,
      expired: true,
    });
    expect(await accept(beto.id, invitation.tokenHash)).toEqual({ outcome: "expired" });
    expect(
      await admin`select 1 from app.invitation where organizer_id = ${casa.organizerId}`,
    ).toHaveLength(0);
  });

  it("only deletes the invitation of a person who is already a member", async () => {
    const casa = await casaWithCaio();
    const invitation = await arrangeInvitation(admin, {
      organizerId: casa.organizerId,
      invitedByMembershipId: casa.ownerMembershipId,
      email: caio.email,
    });
    expect(await accept(caio.id, invitation.tokenHash)).toEqual({
      outcome: "already_member",
      organizerId: casa.organizerId,
    });
    const rows = await admin`select 1 from app.membership
                             where organizer_id = ${casa.organizerId} and person_id = ${caio.id}`;
    expect(rows).toHaveLength(1);
  });

  it("answers not_found to an unknown code and refuses a caller without session", async () => {
    expect(await accept(beto.id, "0".repeat(64))).toEqual({ outcome: "not_found" });
    await refused(asNobody((tx) => tx`select app.accept_invitation(${"0".repeat(64)})`));
  });
});

describe("app.end_membership (BR11.2–BR11.4)", () => {
  const end = (personId: string, membershipId: string, reason: string) =>
    asPerson(appServer, personId, async (tx) => {
      const [row] = await tx`select app.end_membership(${membershipId}, ${reason}) as ended`;
      return row!.ended as boolean;
    });

  it("lets a member leave, keeping no personal data in the ended membership (NFR7.9)", async () => {
    const casa = await casaWithCaio();
    expect(await end(caio.id, casa.caioMembershipId, "left")).toBe(true);
    expect(await membership(casa.caioMembershipId)).toMatchObject({
      person_id: null,
      display_name: null,
      last_used_at: null,
      status: "ended",
      ended_at: expect.any(Date),
    });
    // A second time finds it ended and does nothing.
    expect(await end(caio.id, casa.caioMembershipId, "left")).toBe(false);
  });

  it("lets the owner remove another member, but not herself", async () => {
    const casa = await casaWithCaio();
    await refused(end(ana.id, casa.ownerMembershipId, "removed"));
    expect(await end(ana.id, casa.caioMembershipId, "removed")).toBe(true);
    expect(await membership(casa.caioMembershipId)).toMatchObject({ status: "ended" });
  });

  it("refuses the owner leaving, a member removing, a non-member and no session", async () => {
    const casa = await casaWithCaio();
    await refused(end(ana.id, casa.ownerMembershipId, "left"));
    await refused(end(caio.id, casa.ownerMembershipId, "removed"));
    await refused(end(beto.id, casa.caioMembershipId, "removed"));
    await refused(end(beto.id, casa.caioMembershipId, "left"));
    await refused(
      asNobody((tx) => tx`select app.end_membership(${casa.caioMembershipId}, 'left')`),
    );
    expect(await membership(casa.caioMembershipId)).toMatchObject({ status: "active" });
    expect(await membership(casa.ownerMembershipId)).toMatchObject({ status: "active" });
  });

  it("refuses leaving the personal organizer and an unknown reason (BR9.4)", async () => {
    await refused(end(ana.id, ana.space.membershipId, "left"));
    const casa = await casaWithCaio();
    await expectDbError(end(caio.id, casa.caioMembershipId, "bored"), "22023");
  });
});

describe("app.transfer_ownership_on_exit (BR12.2)", () => {
  const transfer = (personId: string, organizerId: string) =>
    asPerson(appServer, personId, async (tx) => {
      const [row] = await tx`select app.transfer_ownership_on_exit(${organizerId}) as next`;
      return row!.next as string | null;
    });

  it("hands the organizer to the oldest active member", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    const older = await arrangeMember(admin, casa.organizerId, beto, new Date("2026-01-01"));
    await arrangeMember(admin, casa.organizerId, caio, new Date("2026-06-01"));
    expect(await transfer(ana.id, casa.organizerId)).toBe(older);
    expect(await membership(older)).toMatchObject({ role: "owner", status: "active" });
    expect(await membership(casa.ownerMembershipId)).toMatchObject({
      role: "member",
      status: "active",
    });
  });

  it("answers null when the owner is alone", async () => {
    const casa = await arrangeShared(appServer, ana, "Sozinha");
    expect(await transfer(ana.id, casa.organizerId)).toBeNull();
    expect(await membership(casa.ownerMembershipId)).toMatchObject({ role: "owner" });
  });

  it("refuses a member, a non-member and no session", async () => {
    const casa = await casaWithCaio();
    await refused(transfer(caio.id, casa.organizerId));
    await refused(transfer(beto.id, casa.organizerId));
    await refused(asNobody((tx) => tx`select app.transfer_ownership_on_exit(${casa.organizerId})`));
    expect(await membership(casa.ownerMembershipId)).toMatchObject({ role: "owner" });
  });
});

describe("app.delete_organizer (BR12.1, plan adjustment 2)", () => {
  const remove = (personId: string, organizerId: string) =>
    asPerson(appServer, personId, (tx) => tx`select app.delete_organizer(${organizerId})`);

  it("lets the owner delete a shared organizer with its memberships and invitations", async () => {
    const casa = await casaWithCaio();
    await arrangeInvitation(admin, {
      organizerId: casa.organizerId,
      invitedByMembershipId: casa.ownerMembershipId,
      email: `x-${randomUUID()}@teste.local`,
    });
    await asPerson(appServer, ana.id, async (tx) => {
      // The categories go first, through the OrganizerDeleted cleanup of U2.
      await tx`select app.delete_organizer_categories(${casa.organizerId})`;
      await tx`select app.delete_organizer(${casa.organizerId})`;
    });
    for (const table of ["organizer", "membership", "invitation"]) {
      const column = table === "organizer" ? "id" : "organizer_id";
      expect(
        await admin.unsafe(`select 1 from app.${table} where ${column} = $1`, [casa.organizerId]),
        table,
      ).toHaveLength(0);
    }
  });

  it("refuses a member, a non-member, no session and the personal organizer", async () => {
    const casa = await casaWithCaio();
    await refused(remove(caio.id, casa.organizerId));
    await refused(remove(beto.id, casa.organizerId));
    await refused(asNobody((tx) => tx`select app.delete_organizer(${casa.organizerId})`));
    await deleteTransactionsOf(admin, ana.space.organizerId);
    await refused(remove(ana.id, ana.space.organizerId));
    expect(await admin`select 1 from app.organizer where id = ${casa.organizerId}`).toHaveLength(1);
    expect(
      await admin`select 1 from app.organizer where id = ${ana.space.organizerId}`,
    ).toHaveLength(1);
  });

  it("fails whole while transactions of the organizer are left (until U4)", async () => {
    const casa = await arrangeShared(appServer, ana, "Com lançamentos");
    const [category] = await admin`
      insert into app.category (organizer_id, name, kind, is_default, sort_order)
      values (${casa.organizerId}, 'Mercado', 'expense', true, 0) returning id`;
    await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                            author_membership_id, idempotency_key)
                values (${casa.organizerId}, 'expense', 100, ${category!.id}, current_date,
                        ${casa.ownerMembershipId}, gen_random_uuid())`;
    await expectDbError(remove(ana.id, casa.organizerId), SQLSTATE.foreignKeyViolation);
    expect(await membership(casa.ownerMembershipId)).toMatchObject({ status: "active" });
  });
});

describe("app.delete_sole_organizer_on_account_deletion (BR12.2, plan adjustment 2)", () => {
  const flagged = (personId: string, organizerId: string) =>
    asPerson(appServer, personId, async (tx) => {
      await tx`select set_config('app.account_deleting', 'on', true)`;
      await tx`select app.delete_organizer_categories(${organizerId})`;
      await tx`select app.delete_sole_organizer_on_account_deletion(${organizerId})`;
    });

  it("refuses without the mark of the account deletion, even the sole owner", async () => {
    const solo = await arrangeNamedPerson(appServer, admin, "s", "Solo");
    await deleteTransactionsOf(admin, solo.space.organizerId);
    await refused(
      asPerson(
        appServer,
        solo.id,
        (tx) => tx`select app.delete_sole_organizer_on_account_deletion(${solo.space.organizerId})`,
      ),
    );
    expect(
      await admin`select 1 from app.organizer where id = ${solo.space.organizerId}`,
    ).toHaveLength(1);
  });

  it("deletes the personal organizer of the only participant inside the deletion", async () => {
    const solo = await arrangeNamedPerson(appServer, admin, "s", "Solo");
    await deleteTransactionsOf(admin, solo.space.organizerId);
    await flagged(solo.id, solo.space.organizerId);
    expect(
      await admin`select 1 from app.organizer where id = ${solo.space.organizerId}`,
    ).toHaveLength(0);
  });

  it("refuses an organizer with other active members, a non-member and no session", async () => {
    const casa = await casaWithCaio();
    await refused(flagged(ana.id, casa.organizerId));
    await refused(
      asPerson(appServer, beto.id, async (tx) => {
        await tx`select set_config('app.account_deleting', 'on', true)`;
        await tx`select app.delete_sole_organizer_on_account_deletion(${casa.organizerId})`;
      }),
    );
    await refused(
      asNobody(async (tx) => {
        await tx`select set_config('app.account_deleting', 'on', true)`;
        await tx`select app.delete_sole_organizer_on_account_deletion(${casa.organizerId})`;
      }),
    );
    expect(await admin`select 1 from app.organizer where id = ${casa.organizerId}`).toHaveLength(1);
  });
});

describe("app.delete_my_pending_invitations (BR10.8)", () => {
  it("deletes only the invitations to the caller's email, in every organizer", async () => {
    const dani = await arrangeNamedPerson(appServer, admin, "d", "Dani");
    const casa = await arrangeShared(appServer, ana, "Casa");
    const viagem = await arrangeShared(appServer, ana, "Viagem");
    for (const organizer of [casa, viagem]) {
      await arrangeInvitation(admin, {
        organizerId: organizer.organizerId,
        invitedByMembershipId: organizer.ownerMembershipId,
        email: dani.email,
      });
    }
    const other = await arrangeInvitation(admin, {
      organizerId: casa.organizerId,
      invitedByMembershipId: casa.ownerMembershipId,
      email: caio.email,
    });
    const count = await asPerson(appServer, dani.id, async (tx) => {
      const [row] = await tx`select app.delete_my_pending_invitations() as count`;
      return row!.count as number;
    });
    expect(count).toBe(2);
    expect(
      await admin`select 1 from app.invitation where invited_email = ${dani.email}`,
    ).toHaveLength(0);
    expect(await admin`select 1 from app.invitation where id = ${other.invitationId}`).toHaveLength(
      1,
    );
    await refused(asNobody((tx) => tx`select app.delete_my_pending_invitations()`));
  });
});

describe("private functions of the path without a person", () => {
  it("previews an invitation with only its state and names, never the email", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    const valid = await arrangeInvitation(admin, {
      organizerId: casa.organizerId,
      invitedByMembershipId: casa.ownerMembershipId,
      email: beto.email,
    });
    const expired = await arrangeInvitation(admin, {
      organizerId: casa.organizerId,
      invitedByMembershipId: casa.ownerMembershipId,
      email: caio.email,
      expired: true,
    });
    const preview = async (tokenHash: string) => {
      const [row] = await appServer`select private.invitation_preview(${tokenHash}) as result`;
      return row!.result as Record<string, unknown>;
    };
    expect(await preview(valid.tokenHash)).toEqual({
      state: "valid",
      organizerName: "Casa",
      inviterName: "Ana",
    });
    expect(await preview(expired.tokenHash)).toEqual({ state: "expired" });
    expect(await preview("f".repeat(64))).toEqual({ state: "not_found" });
    expect(JSON.stringify(await preview(valid.tokenHash))).not.toContain("@");
    // Writes nothing: the expired one is still there.
    expect(
      await admin`select 1 from app.invitation where id = ${expired.invitationId}`,
    ).toHaveLength(1);
  });

  it("are executable by app_server only, and every app function by authenticated only", async () => {
    const rows = await admin<
      {
        name: string;
        definer: boolean;
        config: string[] | null;
        authenticated: boolean;
        anon: boolean;
        service_role: boolean;
        app_server: boolean;
      }[]
    >`
      select n.nspname || '.' || p.proname as name, p.prosecdef as definer, p.proconfig as config,
             has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
             has_function_privilege('anon', p.oid, 'execute') as anon,
             has_function_privilege('service_role', p.oid, 'execute') as service_role,
             has_function_privilege('app_server', p.oid, 'execute') as app_server
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where (n.nspname = 'app' and p.proname in (
               'create_shared_organizer', 'is_member_email', 'accept_invitation', 'end_membership',
               'transfer_ownership_on_exit', 'delete_organizer',
               'delete_sole_organizer_on_account_deletion', 'delete_my_pending_invitations'))
         or (n.nspname = 'private' and p.proname in ('invitation_preview', 'take_invite_quota'))
      order by 1`;
    expect(rows).toHaveLength(10);
    for (const row of rows) {
      const isPrivate = row.name.startsWith("private.");
      expect(row, row.name).toEqual({
        name: row.name,
        definer: true,
        config: ['search_path=""'],
        authenticated: !isPrivate,
        anon: false,
        service_role: false,
        app_server: isPrivate,
      });
    }
    const [trigger] = await admin`
      select has_function_privilege('authenticated', 'app.copy_membership_display_name()'::regprocedure, 'execute') as authenticated`;
    expect(trigger).toEqual({ authenticated: false });
  });
});
