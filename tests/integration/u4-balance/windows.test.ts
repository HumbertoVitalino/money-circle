import { describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson } from "../support/db";
import { backdateExit, backdateJoin, endMembershipAs, windowsOf } from "../support/balance";
import { arrangeSplitCasa, type SplitMember } from "../support/income-split";
import { arrangeMember } from "../support/organizers";

// Intent 261206, U4 (NFR2.24 (e)): private.my_membership_windows answers, for the caller only, one
// window per participation: an active one without bounds, an ended one up to the exit month, and
// after a return the newer participation from its joining month, so no month counts twice and the
// months between leaving and coming back do not count.
const admin = adminSql();
const appServer = appServerSql();

async function returnTo(organizerId: string, member: SplitMember, month: string): Promise<string> {
  return arrangeMember(admin, organizerId, member.person, new Date(`${month}-05T12:00:00Z`));
}

describe("private.my_membership_windows (NFR2.24)", () => {
  it("one active participation has no bounds; the personal organizer is there too", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana"]);
    const ana = casa.members[1]!;
    const windows = await windowsOf(admin, ana.person.id);
    expect(windows).toHaveLength(2);
    expect(windows).toContainEqual({
      organizer_id: casa.organizerId,
      membership_id: ana.membershipId,
      from_month: null,
      to_month: null,
      ended: false,
    });
    expect(windows).toContainEqual(
      expect.objectContaining({ organizer_id: ana.person.space.organizerId, ended: false }),
    );
  });

  it("leaving and coming back in different months: the gap does not count", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana"]);
    const [rafa, ana] = casa.members as [SplitMember, SplitMember];
    await backdateJoin(admin, ana.membershipId, "2025-01");
    await endMembershipAs(appServer, rafa, ana, "removed");
    await backdateExit(admin, ana.membershipId, "2025-03");
    const back = await returnTo(casa.organizerId, ana, "2025-05");
    const windows = (await windowsOf(admin, ana.person.id)).filter(
      (w) => w.organizer_id === casa.organizerId,
    );
    expect(windows).toEqual([
      {
        organizer_id: casa.organizerId,
        membership_id: ana.membershipId,
        from_month: null,
        to_month: "2025-03",
        ended: true,
      },
      {
        organizer_id: casa.organizerId,
        membership_id: back,
        from_month: "2025-05",
        to_month: null,
        ended: false,
      },
    ]);
  });

  it("leaving and coming back in the same month: that month counts once, by the newer", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana"]);
    const [rafa, ana] = casa.members as [SplitMember, SplitMember];
    await backdateJoin(admin, ana.membershipId, "2025-01");
    await endMembershipAs(appServer, rafa, ana, "removed");
    await backdateExit(admin, ana.membershipId, "2025-06");
    const back = await returnTo(casa.organizerId, ana, "2025-06");
    const windows = (await windowsOf(admin, ana.person.id)).filter(
      (w) => w.organizer_id === casa.organizerId,
    );
    expect(windows.map((w) => [w.membership_id, w.from_month, w.to_month, w.ended])).toEqual([
      [ana.membershipId, null, "2025-05", true],
      [back, "2025-06", null, false],
    ]);
  });

  it("a deleted organizer leaves no window", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana"]);
    const [rafa, ana] = casa.members as [SplitMember, SplitMember];
    await endMembershipAs(appServer, rafa, ana, "removed");
    await admin`delete from app.category where organizer_id = ${casa.organizerId}`;
    await asPerson(
      appServer,
      rafa.person.id,
      (tx) => tx`select app.delete_organizer(${casa.organizerId}::uuid)`,
    );
    const windows = await windowsOf(admin, ana.person.id);
    expect(windows.some((w) => w.organizer_id === casa.organizerId)).toBe(false);
  });

  it("another person's participations never come back", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana"]);
    const [rafa, ana] = casa.members as [SplitMember, SplitMember];
    await endMembershipAs(appServer, rafa, ana, "removed");
    const windows = await windowsOf(admin, rafa.person.id);
    expect(windows.some((w) => w.membership_id === ana.membershipId)).toBe(false);
  });
});
