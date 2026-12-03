import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { createMembershipRepository } from "@/organizers/infrastructure/membership-repository";
import { createOrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import {
  adminSql,
  appServerSql,
  arrangePersonalSpace,
  asPerson,
  createAuthUser,
  expectDbError,
  SQLSTATE,
} from "../support/db";
import { arrangeNamedPerson, arrangeShared, type NamedPerson } from "../support/organizers";

// The membership migration in four steps (infrastructure-specification.md, NFR9.x): existing
// memberships get their name before the restrictions, and the U1 insert without a name keeps
// working between the migration and the publication.
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
});

afterAll(async () => {
  await closeDatabase();
});

/** The step 2 statements of the hand-written migration, exactly as they are in the file. */
function stepTwoSql(): string {
  const folder = new URL("../../../supabase/migrations/", import.meta.url);
  const file = readdirSync(folder).find((name) => name.endsWith("_u3_organizers_security.sql"));
  if (!file) throw new Error("u3_organizers_security migration not found");
  const text = readFileSync(new URL(file, folder), "utf8");
  const start = text.indexOf("-- membership, step 2");
  const end = text.indexOf("-- membership, step 3");
  if (start < 0 || end < 0) throw new Error("step markers not found in the migration");
  return text.slice(text.indexOf("\n", start) + 1, text.lastIndexOf("-- ----", end));
}

class Rollback extends Error {}

describe("membership migration, step 2 (fill before restricting)", () => {
  it("gives the existing memberships their name and empties the ended ones", async () => {
    const constraints = await admin<{ name: string; definition: string }[]>`
      select conname as name, pg_get_constraintdef(oid) as definition from pg_constraint
      where conrelid = 'app.membership'::regclass
        and conname in ('membership_active_has_person', 'membership_ended_without_person')`;
    expect(constraints).toHaveLength(2);
    const organizerId = randomUUID();
    const activeId = randomUUID();
    const endedId = randomUUID();

    let checked = false;
    await expect(
      admin.begin(async (tx) => {
        // The shape of the table before the migration: no name, an ended row with its person.
        for (const { name } of constraints) {
          await tx.unsafe(`alter table app.membership drop constraint ${name}`);
        }
        await tx`alter table app.membership disable trigger membership_copy_display_name`;
        await tx`insert into app.organizer (id, name, kind) values (${organizerId}, 'Antiga', 'shared')`;
        await tx`insert into app.membership (id, organizer_id, person_id, role, status)
                 values (${activeId}, ${organizerId}, ${ana.id}, 'owner', 'active'),
                        (${endedId}, ${organizerId}, ${ana.id}, 'member', 'ended')`;

        await tx.unsafe(stepTwoSql());

        const rows =
          await tx`select id, person_id, display_name, status, ended_at is not null as ended
                              from app.membership where organizer_id = ${organizerId}`;
        expect(rows.find((r) => r.id === activeId)).toMatchObject({
          person_id: ana.id,
          display_name: "Ana",
          ended: false,
        });
        expect(rows.find((r) => r.id === endedId)).toMatchObject({
          person_id: null,
          display_name: null,
          ended: true,
        });
        // Step 4 then holds for every row.
        await tx`alter table app.membership enable trigger membership_copy_display_name`;
        for (const { name, definition } of constraints) {
          await tx.unsafe(`alter table app.membership add constraint ${name} ${definition}`);
        }
        checked = true;
        throw new Rollback();
      }),
    ).rejects.toBeInstanceOf(Rollback);
    expect(checked).toBe(true);
  });
});

describe("membership migration, step 3 (the name-copy trigger)", () => {
  it("keeps the U1 activation insert, without a name, working", async () => {
    const person = await createAuthUser("u", "Ursula");
    const organizerId = randomUUID();
    const membershipId = randomUUID();
    await withPersonTransaction(person.id, async (tx) => {
      // The profile as the activation writes it (U1).
      await tx.execute(
        sql`insert into app.user_profile (person_id, display_name, email, activated_at)
            values (${person.id}, 'Ursula', ${person.email}, now())`,
      );
      await createOrganizerRepository(tx).createPersonal({
        organizerId,
        ownerPersonId: person.id,
        name: "Pessoal",
      });
      await createMembershipRepository(tx).createOwner({
        membershipId,
        organizerId,
        personId: person.id,
      });
    });
    const [row] = await admin`select display_name, role, status from app.membership
                              where id = ${membershipId}`;
    expect(row).toEqual({ display_name: "Ursula", role: "owner", status: "active" });
  });

  it("copies the name for the arrangement of the earlier Units too", async () => {
    const person = await createAuthUser("v");
    const space = await arrangePersonalSpace(appServer, person);
    const [row] =
      await admin`select display_name from app.membership where id = ${space.membershipId}`;
    expect(row?.display_name).toBe("Pessoa Teste");
  });

  it("keeps a name given on insert", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    const [row] =
      await admin`select display_name from app.membership where id = ${casa.ownerMembershipId}`;
    expect(row?.display_name).toBe("Ana");
  });
});

describe("membership migration, step 4 (the restrictions)", () => {
  it("refuses an active membership without person or name", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    await expectDbError(
      admin`insert into app.membership (organizer_id, person_id, role, status)
            values (${casa.organizerId}, null, 'member', 'active')`,
      SQLSTATE.checkViolation,
    );
  });

  it("refuses an ended membership that keeps the person, the name or the last use (NFR7.9)", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    for (const values of [
      admin`insert into app.membership (organizer_id, person_id, role, status, ended_at)
            values (${casa.organizerId}, ${ana.id}, 'member', 'ended', now())`,
      admin`insert into app.membership (organizer_id, display_name, role, status, ended_at)
            values (${casa.organizerId}, 'Ana', 'member', 'ended', now())`,
      admin`insert into app.membership (organizer_id, role, status, ended_at, last_used_at)
            values (${casa.organizerId}, 'member', 'ended', now(), now())`,
      admin`insert into app.membership (organizer_id, role, status)
            values (${casa.organizerId}, 'member', 'ended')`,
    ]) {
      await expectDbError(values, SQLSTATE.checkViolation);
    }
    const ended = await admin`insert into app.membership (organizer_id, role, status, ended_at)
                              values (${casa.organizerId}, 'member', 'ended', now())`;
    expect(ended.count).toBe(1);
  });

  it("refuses a second active owner in the same organizer (NFR9.14)", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    const beto = await createAuthUser("b");
    await arrangePersonalSpace(appServer, beto);
    await expectDbError(
      admin`insert into app.membership (organizer_id, person_id, role, status)
            values (${casa.organizerId}, ${beto.id}, 'owner', 'active')`,
      SQLSTATE.uniqueViolation,
    );
  });

  it("refuses an invitation valid for more than 7 days (plan adjustment 5)", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    await expectDbError(
      asPerson(
        appServer,
        ana.id,
        (tx) =>
          tx`insert into app.invitation (organizer_id, invited_email, invited_by_membership_id, token_hash, expires_at)
             values (${casa.organizerId}, ${`x-${randomUUID()}@teste.local`}, ${casa.ownerMembershipId},
                     ${"a".repeat(64)}, now() + interval '8 days')`,
      ),
      SQLSTATE.checkViolation,
    );
    await expectDbError(
      admin`insert into app.invitation (organizer_id, invited_email, invited_by_membership_id, token_hash, expires_at)
            values (${casa.organizerId}, 'Maiuscula@Teste.local', ${casa.ownerMembershipId},
                    ${"b".repeat(64)}, now() + interval '7 days')`,
      SQLSTATE.checkViolation,
    );
  });

  it("makes the person optional and adds the name and the end of a membership", async () => {
    const columns = await admin<{ column: string; nullable: string }[]>`
      select column_name as column, is_nullable as nullable from information_schema.columns
      where table_schema = 'app' and table_name = 'membership'
        and column_name in ('person_id', 'display_name', 'ended_at')
      order by column_name`;
    expect(columns).toEqual([
      { column: "display_name", nullable: "YES" },
      { column: "ended_at", nullable: "YES" },
      { column: "person_id", nullable: "YES" },
    ]);
  });
});
