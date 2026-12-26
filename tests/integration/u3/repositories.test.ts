import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createLedgerPort } from "@/ledger/application/ledger-port";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import { createInvitationRepository } from "@/organizers/infrastructure/invitation-repository";
import { createMembershipRepository } from "@/organizers/infrastructure/membership-repository";
import {
  buildListForPersonQuery,
  createOrganizerRepository,
} from "@/organizers/infrastructure/organizer-repository";
import { closeDatabase } from "@/platform/db/client";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql, expectDbError, SQLSTATE } from "../support/db";
import {
  arrangeInvitation,
  arrangeMember,
  arrangeNamedPerson,
  arrangeShared,
  newInviteCode,
  type NamedPerson,
} from "../support/organizers";

// The U3 repositories against the local Supabase, through the application's own path
// (withPersonTransaction): their behaviour, the switcher in 300 ms with 20 organizers and the
// deletion of an organizer with 5.000 transactions and 10 members in 5 s (NFR1.8, NFR1.11,
// NFR10.7).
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

afterAll(async () => {
  await closeDatabase();
});

const repos = (tx: PersonTx) => ({
  organizers: createOrganizerRepository(tx),
  memberships: createMembershipRepository(tx),
  invitations: createInvitationRepository(tx),
});

function plusDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

/** Inlines the parameters of a drizzle query for EXPLAIN (test-only, trusted values). */
function inline(query: { sql: string; params: unknown[] }): string {
  return query.sql.replace(/\$(\d+)/g, (_, index: string) => {
    return `'${String(query.params[Number(index) - 1]).replaceAll("'", "''")}'`;
  });
}

interface PlanNode {
  "Node Type": string;
  "Relation Name"?: string;
  "Index Name"?: string;
  Plans?: PlanNode[];
}

function nodesOf(plan: PlanNode): PlanNode[] {
  return [plan, ...(plan.Plans ?? []).flatMap(nodesOf)];
}

describe("organizer and membership repositories", () => {
  it("creates a shared organizer and lists the active members by joining date", async () => {
    const organizerId = await withPersonTransaction(ana, (tx) =>
      repos(tx).organizers.createShared("Casa"),
    );
    await arrangeMember(admin, organizerId, caio, new Date("2026-03-01"));
    await arrangeMember(admin, organizerId, beto, new Date("2026-02-01"));
    const members = await withPersonTransaction(beto, async (tx) => ({
      list: await repos(tx).memberships.listActiveMembers(organizerId),
      count: await repos(tx).memberships.countActive(organizerId),
    }));
    expect(members.list.map((m) => [m.displayName, m.role])).toEqual([
      ["Beto", "member"],
      ["Caio", "member"],
      ["Ana", "owner"],
    ]);
    expect(members.count).toBe(3);
  });

  it("gives labels of the organizer's memberships only, ended ones included (BR11.6)", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    const caioMembershipId = await arrangeMember(admin, casa.organizerId, caio);
    await withPersonTransaction(caio, (tx) => repos(tx).memberships.end(caioMembershipId, "left"));
    const labels = await withPersonTransaction(ana, (tx) =>
      repos(tx).memberships.findLabels(casa.organizerId, [
        casa.ownerMembershipId,
        caioMembershipId,
        beto.space.membershipId,
        randomUUID(),
      ]),
    );
    expect(labels.sort((a, b) => a.membershipId.localeCompare(b.membershipId))).toEqual(
      [
        { membershipId: casa.ownerMembershipId, status: "active", displayName: "Ana" },
        { membershipId: caioMembershipId, status: "ended", displayName: null },
      ].sort((a, b) => a.membershipId.localeCompare(b.membershipId)),
    );
    // A non-member gets nothing at all (BR13.1).
    const outside = await withPersonTransaction(beto, (tx) =>
      repos(tx).memberships.findLabels(casa.organizerId, [casa.ownerMembershipId]),
    );
    expect(outside).toEqual([]);
  });

  it("ends, hands over and answers the member email check through the restricted functions", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    const betoMembershipId = await arrangeMember(admin, casa.organizerId, beto);
    await withPersonTransaction(ana, async (tx) => {
      const { memberships } = repos(tx);
      expect(await memberships.isMemberEmail(casa.organizerId, beto.email)).toBe(true);
      expect(await memberships.isMemberEmail(casa.organizerId, caio.email)).toBe(false);
      expect(await memberships.transferOwnership(casa.organizerId)).toBe(betoMembershipId);
    });
    await withPersonTransaction(ana, async (tx) => {
      expect(await repos(tx).memberships.end(casa.ownerMembershipId, "account-deleted")).toBe(true);
    });
    const [row] =
      await admin`select role, status from app.membership where id = ${betoMembershipId}`;
    expect(row).toEqual({ role: "owner", status: "active" });
  });

  it("deletes the sole organizer only after marking the account deletion", async () => {
    const solo = await arrangeShared(appServer, caio, "Só eu");
    await expectDbError(
      withPersonTransaction(caio, (tx) =>
        repos(tx).organizers.deleteSoleOnAccountDeletion(solo.organizerId),
      ),
      SQLSTATE.insufficientPrivilege,
    );
    await withPersonTransaction(caio, async (tx) => {
      await repos(tx).organizers.markAccountDeletion();
      await repos(tx).organizers.deleteSoleOnAccountDeletion(solo.organizerId);
    });
    expect(await admin`select 1 from app.organizer where id = ${solo.organizerId}`).toHaveLength(0);
  });
});

describe("invitation repository", () => {
  it("inserts, finds, renews and deletes, and a second insert to the same email is false", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    const email = `nova-${randomUUID()}@teste.local`;
    const now = new Date();
    const first = { invitationId: randomUUID(), tokenHash: newInviteCode().tokenHash };
    await withPersonTransaction(ana, async (tx) => {
      const { invitations } = repos(tx);
      const base = {
        organizerId: casa.organizerId,
        invitedEmail: email,
        invitedByMembershipId: casa.ownerMembershipId,
        sentAt: now,
        expiresAt: plusDays(now, 7),
      };
      expect(await invitations.insert({ ...base, ...first })).toBe(true);
      // The collision leaves the transaction usable (NFR9.14).
      expect(
        await invitations.insert({
          ...base,
          invitationId: randomUUID(),
          tokenHash: newInviteCode().tokenHash,
        }),
      ).toBe(false);
      expect(await invitations.findByEmail(casa.organizerId, email)).toMatchObject({
        invitationId: first.invitationId,
      });
      const later = plusDays(now, 1);
      expect(
        await invitations.renew({
          organizerId: casa.organizerId,
          invitationId: first.invitationId,
          tokenHash: newInviteCode().tokenHash,
          sentAt: later,
          expiresAt: plusDays(later, 7),
        }),
      ).toBe(true);
      const pending = await invitations.listPending(casa.organizerId);
      expect(pending).toHaveLength(1);
      expect(pending[0]?.sentAt.getTime()).toBe(later.getTime());
      expect(await invitations.delete(casa.organizerId, first.invitationId)).toBe(true);
      expect(await invitations.delete(casa.organizerId, first.invitationId)).toBe(false);
    });
  });

  it("deletes the expired invitations of the organizer only (BR10.8)", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    const expired = await arrangeInvitation(admin, {
      organizerId: casa.organizerId,
      invitedByMembershipId: casa.ownerMembershipId,
      email: `velho-${randomUUID()}@teste.local`,
      expired: true,
    });
    const valid = await arrangeInvitation(admin, {
      organizerId: casa.organizerId,
      invitedByMembershipId: casa.ownerMembershipId,
      email: `novo-${randomUUID()}@teste.local`,
    });
    const removed = await withPersonTransaction(ana, (tx) =>
      repos(tx).invitations.deleteExpired(casa.organizerId, new Date()),
    );
    expect(removed).toBe(1);
    expect(
      await admin`select id from app.invitation where organizer_id = ${casa.organizerId}`,
    ).toEqual([{ id: valid.invitationId }]);
    expect(expired.invitationId).not.toBe(valid.invitationId);
  });

  it("accepts through app.accept_invitation and deletes the caller's pending invitations", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    const invitation = await arrangeInvitation(admin, {
      organizerId: casa.organizerId,
      invitedByMembershipId: casa.ownerMembershipId,
      email: caio.email,
    });
    expect(
      await withPersonTransaction(caio, (tx) => repos(tx).invitations.accept(invitation.tokenHash)),
    ).toEqual({ outcome: "accepted", organizerId: casa.organizerId });
    const viagem = await arrangeShared(appServer, ana, "Viagem");
    await arrangeInvitation(admin, {
      organizerId: viagem.organizerId,
      invitedByMembershipId: viagem.ownerMembershipId,
      email: caio.email,
    });
    expect(await withPersonTransaction(caio, (tx) => repos(tx).invitations.deleteMine())).toBe(1);
  });
});

describe("the switcher in 300 ms with 20 organizers (NFR1.8, NFR10.7)", () => {
  let dani: NamedPerson;

  beforeAll(async () => {
    dani = await arrangeNamedPerson(appServer, admin, "d", "Dani");
    for (let i = 1; i < 20; i += 1) await arrangeShared(appServer, dani, `Organizador ${i}`);
    // Other people's data around it: ended memberships and pending invitations of other
    // organizers, so the planner has a reason to use the indexes.
    const noise = await arrangeShared(appServer, ana, "Ruído");
    await admin`insert into app.membership (organizer_id, role, status, ended_at)
                select ${noise.organizerId}, 'member', 'ended', now()
                from generate_series(1, 5000)`;
    await admin`insert into app.invitation (organizer_id, invited_email, invited_by_membership_id,
                                           token_hash, expires_at)
                select ${noise.organizerId}, 'ruido-' || g || '@teste.local', ${noise.ownerMembershipId},
                       encode(sha256(convert_to('ruido-' || g, 'UTF8')), 'hex'), now() + interval '7 days'
                from generate_series(1, 5000) as g`;
    await admin.unsafe("vacuum analyze app.membership");
    await admin.unsafe("vacuum analyze app.invitation");
    await admin.unsafe("vacuum analyze app.organizer");
  }, 120_000);

  it("lists the 20 organizers in one query within 300 ms", async () => {
    await withPersonTransaction(dani, (tx) => repos(tx).organizers.listForPerson(dani.id));
    const durations: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      const started = performance.now();
      const port = await withPersonTransaction(dani, (tx) =>
        createOrganizersPort({
          personId: dani.id,
          organizers: createOrganizerRepository(tx),
          memberships: createMembershipRepository(tx),
          invitations: createInvitationRepository(tx),
        }).listMyOrganizers(),
      );
      durations.push(performance.now() - started);
      expect(port.ok && port.value).toHaveLength(20);
    }
    durations.sort((a, b) => a - b);
    expect(durations[2]).toBeLessThanOrEqual(300);
  });

  it("is answered by the membership index of the person", async () => {
    const plan = await withPersonTransaction(dani, async (tx) => {
      const query = buildListForPersonQuery(tx, dani.id).toSQL();
      const rows = await tx.execute(sql.raw(`explain (format json) ${inline(query)}`));
      return (rows[0] as { "QUERY PLAN": { Plan: PlanNode }[] })["QUERY PLAN"][0]!.Plan;
    });
    const nodes = nodesOf(plan);
    expect(nodes.map((n) => n["Index Name"])).toContain("membership_person_status_idx");
    expect(
      nodes.filter((n) => n["Node Type"] === "Seq Scan" && n["Relation Name"] === "membership"),
    ).toEqual([]);
  });

  it("looks the invitation code up by its unique index (the accept and the preview)", async () => {
    const [row] = await admin`explain (format json)
      select * from app.invitation where token_hash = ${newInviteCode().tokenHash}`;
    const plan = (row!["QUERY PLAN"] as { Plan: PlanNode }[])[0]!.Plan;
    expect(nodesOf(plan).map((n) => n["Index Name"])).toContain("invitation_token_hash_key");
  });
});

describe("deleting an organizer with 5.000 transactions and 10 members in 5 s (NFR1.11)", () => {
  it("publishes the cleanup, deletes the transactions as the Ledger would, then the organizer", async () => {
    const big = await arrangeShared(appServer, ana, "Grande");
    const members = [big.ownerMembershipId];
    for (let i = 0; i < 9; i += 1) {
      const person = await arrangeNamedPerson(appServer, admin, `m${i}`, `Membro ${i}`);
      members.push(await arrangeMember(admin, big.organizerId, person));
    }
    const [category] =
      await admin`insert into app.category (organizer_id, name, kind, is_default, sort_order)
                                   values (${big.organizerId}, 'Mercado', 'expense', true, 0) returning id`;
    await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                            author_membership_id, idempotency_key)
                select ${big.organizerId}, 'expense', 100 + g, ${category!.id}, current_date - (g % 300),
                       (${members}::uuid[])[1 + (g % ${members.length})], gen_random_uuid()
                from generate_series(1, 5000) as g`;
    await admin.unsafe("analyze app.transaction");

    const count = await withPersonTransaction(ana, async (tx) => {
      const ledger = createLedgerPort({
        organizers: createOrganizersPort({
          personId: ana.id,
          organizers: createOrganizerRepository(tx),
          memberships: createMembershipRepository(tx),
          invitations: createInvitationRepository(tx),
        }),
        transactions: createTransactionRepository(tx),
      });
      return ledger.countOrganizerTransactions(big.organizerId);
    });
    expect(count).toEqual({ ok: true, value: { count: 5000 } });

    const claims = JSON.stringify({ sub: ana.id, role: "authenticated" });
    const started = performance.now();
    await admin.begin(async (tx) => {
      await tx`select set_config('role', 'authenticated', true), set_config('request.jwt.claims', ${claims}, true)`;
      // OrganizerDeleted, Categories (U2): while Ana is still the active owner.
      await tx`select app.delete_organizer_categories(${big.organizerId})`;
      // Ledger (U4) stands-in: the migration owner deletes the transactions.
      await tx`reset role`;
      await tx`delete from app.transaction where organizer_id = ${big.organizerId}`;
      await tx`select set_config('role', 'authenticated', true)`;
      await tx`select app.delete_organizer(${big.organizerId})`;
    });
    const elapsed = performance.now() - started;
    expect(elapsed).toBeLessThanOrEqual(5_000);
    expect(await admin`select 1 from app.organizer where id = ${big.organizerId}`).toHaveLength(0);
    expect(
      await admin`select 1 from app.membership where organizer_id = ${big.organizerId}`,
    ).toHaveLength(0);
  }, 120_000);
});
