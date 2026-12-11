import { beforeAll, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asAnonymousAuthenticated, expectDbError } from "../support/db";
import {
  arrangeSnapshot,
  backdateExit,
  backdateJoin,
  endMembershipAs,
  leftSplitsAs,
} from "../support/balance";
import {
  arrangeSplitCasa,
  backdateOrganizer,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";

// Intent 261206, U4 (BR3.3; NFR2.24, NFR3.30): app.my_left_month_splits answers, for the months of
// an organizer the caller left, up to the exit month, 'frozen' with the share of that membership
// or 'not-frozen'; never a month after the exit, never another member.
const admin = adminSql();
const appServer = appServerSql();

const M1 = "2025-01";
const M2 = "2025-02";
const M3 = "2025-03";

let casa: SplitCasa;
let rafa: SplitMember;
let ana: SplitMember;

beforeAll(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana"]);
  [rafa, ana] = casa.members as [SplitMember, SplitMember];
  await backdateOrganizer(admin, casa.organizerId, "2025-01");
  await backdateJoin(admin, ana.membershipId, "2025-01");
  await arrangeSnapshot(admin, casa, M1, 10_000, [
    { member: rafa, basisPoints: 6_000, shareCents: 6_000 },
    { member: ana, basisPoints: 4_000, shareCents: 4_000 },
  ]);
  await endMembershipAs(appServer, rafa, ana, "removed");
  await backdateExit(admin, ana.membershipId, M2);
});

describe("app.my_left_month_splits (BR3.3, NFR3.30)", () => {
  it("frozen with the share of that membership, not-frozen otherwise, nothing after the exit", async () => {
    const rows = await leftSplitsAs(appServer, ana.person.id, M1, M3);
    expect(rows.filter((r) => r.organizer_id === casa.organizerId)).toEqual([
      {
        organizer_id: casa.organizerId,
        month: M1,
        status: "frozen",
        proportion_basis_points: 4_000,
        share_cents: 4_000,
      },
      {
        organizer_id: casa.organizerId,
        month: M2,
        status: "not-frozen",
        proportion_basis_points: null,
        share_cents: null,
      },
    ]);
  });

  it("the range limits the months", async () => {
    const rows = await leftSplitsAs(appServer, ana.person.id, M2, M2);
    expect(rows.map((r) => r.month)).toEqual([M2]);
  });

  it("a member who never left gets nothing", async () => {
    expect(await leftSplitsAs(appServer, rafa.person.id, M1, M3)).toEqual([]);
  });

  it("guards: 22023 for a malformed month, 42501 without a session", async () => {
    await expectDbError(leftSplitsAs(appServer, ana.person.id, "2025-00", M3), "22023");
    await expectDbError(
      asAnonymousAuthenticated(
        appServer,
        (tx) => tx`select * from app.my_left_month_splits(${M1}, ${M1})`,
      ),
      "42501",
    );
  });
});
