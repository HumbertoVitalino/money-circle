import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, type Sql } from "../support/db";
import {
  arrangeInvitation,
  arrangeMember,
  arrangeNamedPerson,
  arrangeShared,
  newInviteCode,
  type NamedPerson,
} from "../support/organizers";

// NFR9.14 and NFR3.16: simultaneous requests have a defined result. Each request runs on its own
// connection, so the database really sees them at the same time.
const admin = adminSql();
const pools: Sql[] = Array.from({ length: 4 }, () => appServerSql());
const pool = (index: number) => pools[index % pools.length]!;

let ana: NamedPerson;
let beto: NamedPerson;
let caio: NamedPerson;

beforeAll(async () => {
  ana = await arrangeNamedPerson(pools[0]!, admin, "a", "Ana");
  beto = await arrangeNamedPerson(pools[0]!, admin, "b", "Beto");
  caio = await arrangeNamedPerson(pools[0]!, admin, "c", "Caio");
});

async function settled<T>(tasks: (() => Promise<T>)[]) {
  return Promise.allSettled(tasks.map((task) => task()));
}

describe("simultaneous requests (NFR9.14)", () => {
  it("two accepts of the same invitation create one membership", async () => {
    const casa = await arrangeShared(pools[0]!, ana, "Casa");
    const invitation = await arrangeInvitation(admin, {
      organizerId: casa.organizerId,
      invitedByMembershipId: casa.ownerMembershipId,
      email: beto.email,
    });
    const results = await settled(
      [0, 1].map(
        (i) => () =>
          asPerson(pool(i), beto.id, async (tx) => {
            const [row] = await tx`select app.accept_invitation(${invitation.tokenHash}) as result`;
            return (row!.result as { outcome: string }).outcome;
          }),
      ),
    );
    const outcomes = results.map((r) => (r.status === "fulfilled" ? r.value : "error")).sort();
    expect(outcomes).toEqual(["accepted", "not_found"]);
    const rows = await admin`select 1 from app.membership
                             where organizer_id = ${casa.organizerId} and person_id = ${beto.id}`;
    expect(rows).toHaveLength(1);
  });

  it("two invitations to the same email leave one pending", async () => {
    const casa = await arrangeShared(pools[0]!, ana, "Casa");
    const email = `dupla-${randomUUID()}@teste.local`;
    const results = await settled(
      [0, 1].map(
        (i) => () =>
          asPerson(pool(i), ana.id, async (tx) => {
            const rows = await tx`
              insert into app.invitation (organizer_id, invited_email, invited_by_membership_id,
                                          token_hash, expires_at)
              values (${casa.organizerId}, ${email}, ${casa.ownerMembershipId},
                      ${newInviteCode().tokenHash}, now() + interval '7 days')
              on conflict (organizer_id, invited_email) do nothing
              returning id`;
            return rows.length;
          }),
      ),
    );
    expect(results.map((r) => (r.status === "fulfilled" ? r.value : -1)).sort()).toEqual([0, 1]);
    const rows = await admin`select 1 from app.invitation
                             where organizer_id = ${casa.organizerId} and invited_email = ${email}`;
    expect(rows).toHaveLength(1);
  });

  it("the owner removing and the member leaving at once end the membership once", async () => {
    const casa = await arrangeShared(pools[0]!, ana, "Casa");
    const caioMembershipId = await arrangeMember(admin, casa.organizerId, caio);
    const results = await settled([
      () =>
        asPerson(pool(0), ana.id, async (tx) => {
          const [row] =
            await tx`select app.end_membership(${caioMembershipId}, 'removed') as ended`;
          return row!.ended as boolean;
        }),
      () =>
        asPerson(pool(1), caio.id, async (tx) => {
          const [row] = await tx`select app.end_membership(${caioMembershipId}, 'left') as ended`;
          return row!.ended as boolean;
        }),
    ]);
    const fulfilled = results.filter((r) => r.status === "fulfilled").map((r) => r.value);
    // One of them ends it; the other finds it ended (false), or is refused once Caio is no longer
    // the person of the membership.
    expect(fulfilled.filter((ended) => ended === true)).toHaveLength(1);
    const [row] =
      await admin`select status, person_id from app.membership where id = ${caioMembershipId}`;
    expect(row).toEqual({ status: "ended", person_id: null });
  });

  it("an organizer with active members always has exactly one owner", async () => {
    const casa = await arrangeShared(pools[0]!, ana, "Casa");
    await arrangeMember(admin, casa.organizerId, beto, new Date("2026-01-01"));
    await arrangeMember(admin, casa.organizerId, caio, new Date("2026-02-01"));
    const results = await settled(
      [0, 1].map(
        (i) => () =>
          asPerson(
            pool(i),
            ana.id,
            (tx) => tx`select app.transfer_ownership_on_exit(${casa.organizerId})`,
          ),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const owners = await admin`select person_id from app.membership
                               where organizer_id = ${casa.organizerId} and role = 'owner' and status = 'active'`;
    expect(owners).toEqual([{ person_id: beto.id }]);
  });
});

describe("sending limits under simultaneous requests (NFR3.16, BR10.9)", () => {
  const take = (index: number, personKey: string, invitationKey: string) => async () => {
    const [row] = await pool(index)`
      select private.take_invite_quota(${personKey}, ${invitationKey}) as allowed`;
    return row!.allowed as boolean;
  };
  const allowedCount = (results: PromiseSettledResult<boolean>[]) =>
    results.filter((r) => r.status === "fulfilled" && r.value === true).length;

  it("sends at most 10 emails per person in 24 h, even when 15 arrive at once", async () => {
    const person = `person-${randomUUID()}`;
    const results = await settled(
      Array.from({ length: 15 }, (_, i) => take(i, person, `invitation-${randomUUID()}`)),
    );
    expect(results.every((r) => r.status === "fulfilled")).toBe(true);
    expect(allowedCount(results)).toBe(10);
    const [row] = await admin`select count from private.invite_quota
                              where kind = 'person' and key_hash = ${person}`;
    // A refused request consumes nothing (plan adjustment 1).
    expect(row?.count).toBe(10);
  });

  it("resends the same invitation at most once in 10 minutes", async () => {
    const invitation = `invitation-${randomUUID()}`;
    const results = await settled(
      Array.from({ length: 5 }, (_, i) => take(i, `person-${randomUUID()}`, invitation)),
    );
    expect(allowedCount(results)).toBe(1);
  });

  it("sends at most 100 invitation emails a day in the whole application", async () => {
    const today = admin`to_timestamp(floor(extract(epoch from now()) / 86400) * 86400)`;
    const [before] = await admin`select count from private.invite_quota
                                 where kind = 'app' and key_hash = 'app' and window_start = ${today}`;
    const used = (before?.count as number | undefined) ?? 0;
    const room = 3;
    await admin`insert into private.invite_quota (key_hash, kind, window_start, count)
                values ('app', 'app', ${today}, ${100 - room})
                on conflict (kind, key_hash, window_start) do update set count = excluded.count`;
    try {
      const results = await settled(
        Array.from({ length: 6 }, (_, i) =>
          take(i, `person-${randomUUID()}`, `invitation-${randomUUID()}`),
        ),
      );
      expect(allowedCount(results)).toBe(room);
      const [row] = await admin`select count from private.invite_quota
                                where kind = 'app' and key_hash = 'app' and window_start = ${today}`;
      expect(row?.count).toBe(100);
    } finally {
      await admin`update private.invite_quota set count = ${used}
                  where kind = 'app' and key_hash = 'app' and window_start = ${today}`;
    }
  });
});
