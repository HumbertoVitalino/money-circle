import { beforeAll, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asAnonymousAuthenticated, expectDbError } from "../support/db";
import {
  arrangeCategory,
  arrangeOwned,
  backdateExit,
  backdateJoin,
  endMembershipAs,
  shareInputsAs,
  type ShareInputDbRow,
} from "../support/balance";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";
import { arrangeNamedPerson } from "../support/organizers";

// Intent 261206, U4 (BR3.1, BR3.3; NFR2.23, NFR2.24, NFR3.30): app.my_share_inputs answers only
// the caller's sums, by organizer, month, category and rule, with the `case` of U3; the months of
// an organizer she left come without category and only up to the exit month; a non-member gets
// nothing of the organizer; only the seven columns of the contract.
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let rafa: SplitMember;
let ana: SplitMember;
let bia: SplitMember;
let mercado: string;

const M1 = "2025-01";
const M2 = "2025-02";
const M3 = "2025-03";

function casaRows(rows: ShareInputDbRow[]) {
  return rows
    .filter((r) => r.organizer_id === casa.organizerId)
    .map((r) => [r.month, r.category_id, r.amount_cents, r.rule, r.left_organizer]);
}

beforeAll(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana", "Bia"]);
  [rafa, ana, bia] = casa.members as [SplitMember, SplitMember, SplitMember];
  await backdateJoin(admin, ana.membershipId, "2024-12");
  mercado = await arrangeCategory(admin, casa.organizerId, "Mercado");
  for (const month of [M1, M2, M3]) {
    await arrangeOwned(admin, casa, {
      month,
      amountCents: 10_000,
      author: rafa,
      ownership: "split",
    });
    await arrangeOwned(admin, casa, {
      month,
      amountCents: 3_000,
      author: ana,
      ownership: "author",
      categoryId: mercado,
    });
    await arrangeOwned(admin, casa, {
      month,
      amountCents: 2_000,
      author: rafa,
      ownership: "author",
    });
    await arrangeOwned(admin, casa, {
      month,
      amountCents: 4_000,
      author: rafa,
      ownership: "member",
      owner: ana,
      status: "confirmed",
    });
    await arrangeOwned(admin, casa, {
      month,
      amountCents: 1_000,
      author: rafa,
      ownership: "member",
      owner: ana,
      status: "pending",
    });
    await arrangeOwned(admin, casa, {
      month,
      amountCents: 500,
      author: rafa,
      ownership: "member",
      owner: bia,
      status: "confirmed",
    });
  }
});

describe("an active member (NFR2.23, BR3.1)", () => {
  it("sums by month, category and rule with the rule of U3", async () => {
    const rows = casaRows(await shareInputsAs(appServer, ana.person.id, M1, M1));
    expect(rows).toEqual(
      expect.arrayContaining([
        [M1, casa.categoryId, 10_000, "split", false],
        [M1, casa.categoryId, 4_000, "full", false],
        [M1, mercado, 3_000, "full", false],
        [M1, casa.categoryId, 2_000 + 1_000 + 500, "zero", false],
      ]),
    );
    expect(rows).toHaveLength(4);
  });

  it("another member gets her own rules for the same expenses", async () => {
    const rows = casaRows(await shareInputsAs(appServer, rafa.person.id, M1, M1));
    expect(rows).toEqual(
      expect.arrayContaining([
        [M1, casa.categoryId, 2_000, "full", false],
        [M1, mercado, 3_000, "zero", false],
      ]),
    );
  });

  it("answers only the seven columns of the contract", async () => {
    const [row] = await shareInputsAs(appServer, ana.person.id, M1, M1);
    expect(Object.keys(row!).sort()).toEqual([
      "amount_cents",
      "category_id",
      "left_organizer",
      "month",
      "organizer_id",
      "organizer_kind",
      "rule",
    ]);
  });

  it("a person who is not a member gets nothing of the organizer", async () => {
    const caio = await arrangeNamedPerson(appServer, admin, "caio", "Caio");
    const rows = await shareInputsAs(appServer, caio.id, M1, M3);
    expect(rows.some((r) => r.organizer_id === casa.organizerId)).toBe(false);
  });
});

describe("the guards", () => {
  it.each([
    ["2025-13", M1],
    ["2025-1", M1],
    [M3, M1],
  ])("%s to %s is refused with 22023", async (from, to) => {
    await expectDbError(shareInputsAs(appServer, ana.person.id, from, to), "22023");
  });

  it("without a session it is refused with 42501", async () => {
    await expectDbError(
      asAnonymousAuthenticated(
        appServer,
        (tx) => tx`select * from app.my_share_inputs(${M1}, ${M1})`,
      ),
      "42501",
    );
  });
});

describe("an organizer the caller left (BR3.3, NFR2.24, NFR3.30)", () => {
  beforeAll(async () => {
    await endMembershipAs(appServer, rafa, ana, "removed");
    await backdateExit(admin, ana.membershipId, M2);
  });

  it("counts up to the exit month, without category, marked as left", async () => {
    const rows = casaRows(await shareInputsAs(appServer, ana.person.id, M1, M3));
    expect(rows).toEqual([
      [M1, null, 4_000 + 3_000, "full", true],
      [M1, null, 10_000, "split", true],
      [M1, null, 3_500, "zero", true],
      [M2, null, 4_000 + 3_000, "full", true],
      [M2, null, 10_000, "split", true],
      [M2, null, 3_500, "zero", true],
    ]);
  });

  it("the members who stayed are not affected", async () => {
    const rows = casaRows(await shareInputsAs(appServer, rafa.person.id, M3, M3));
    expect(rows.every((r) => r[4] === false && r[1] !== null)).toBe(true);
    expect(rows.length).toBeGreaterThan(0);
  });
});
