import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { adminSql, appServerSql, expectDbError, SQLSTATE } from "../support/db";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";
import { currentMonth } from "../support/ledger";

// entities.md, BR20.7, NFR5.4: the restrictions of the U6 tables and of split_mode, checked by
// the migration owner (they hold whatever path writes the rows). Since intent 261206 (U1) the
// per-membership income table is gone: the profile sources have their own constraint tests
// (tests/integration/u1-income/migration.test.ts and rls.test.ts).
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let other: SplitCasa;
let ana: SplitMember;
let month: string;

beforeAll(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
  other = await arrangeSplitCasa(appServer, admin, ["Olga", "Paulo"]);
  ana = casa.members[0]!;
  month = await currentMonth(admin);
});

describe("income_sharing_settings", () => {
  it("accepts proportion or amount only, of a member of the same organizer, once", async () => {
    const insert = (membershipId: string, visibility: string) =>
      admin`insert into app.income_sharing_settings (membership_id, organizer_id, visibility)
            values (${membershipId}, ${casa.organizerId}, ${visibility})`;
    await expectDbError(insert(ana.membershipId, "everyone"), SQLSTATE.checkViolation);
    await expectDbError(
      insert(other.members[0]!.membershipId, "proportion"),
      SQLSTATE.foreignKeyViolation,
    );
    await insert(ana.membershipId, "amount");
    await expectDbError(insert(ana.membershipId, "proportion"), SQLSTATE.uniqueViolation);
    const [row] = await admin`select consent_accepted_at is not null as consented
                              from app.income_sharing_settings where membership_id = ${ana.membershipId}`;
    expect(row?.consented).toBe(true);
  });
});

describe("split_snapshot and split_snapshot_share", () => {
  it("refuses an unknown reason, a negative total, a second snapshot of the month and a stranger as reason", async () => {
    const snapshot = (input: { month?: string; total?: number; reason?: string; by?: string }) =>
      admin<{ id: string }[]>`
        insert into app.split_snapshot (organizer_id, month, split_total_cents, reason_membership_id, reason)
        values (${casa.organizerId}, ${input.month ?? "2019-01"}, ${input.total ?? 0},
                ${input.by ?? ana.membershipId}, ${input.reason ?? "left"})
        returning id`;
    await expectDbError(snapshot({ reason: "bored" }), SQLSTATE.checkViolation);
    await expectDbError(snapshot({ total: -1 }), SQLSTATE.checkViolation);
    await expectDbError(
      snapshot({ by: other.members[0]!.membershipId }),
      SQLSTATE.foreignKeyViolation,
    );
    // A total above the integer range is kept exactly (bigint).
    const [first] = await snapshot({ month: "2019-02", total: 3_000_000_000 });
    await expectDbError(snapshot({ month: "2019-02" }), SQLSTATE.uniqueViolation);

    const share = (basisPoints: number, cents: number, membershipId = ana.membershipId) =>
      admin`insert into app.split_snapshot_share (snapshot_id, membership_id, proportion_basis_points, share_cents)
            values (${first!.id}, ${membershipId}, ${basisPoints}, ${cents})`;
    await expectDbError(share(10_001, 0), SQLSTATE.checkViolation);
    await expectDbError(share(-1, 0), SQLSTATE.checkViolation);
    await expectDbError(share(5_000, -1), SQLSTATE.checkViolation);
    await expectDbError(share(5_000, 1, randomUUID()), SQLSTATE.foreignKeyViolation);
    await share(5_000, 1_500_000_000);
    await expectDbError(share(5_000, 0), SQLSTATE.uniqueViolation);
    const [row] = await admin`select split_total_cents::text as total from app.split_snapshot
                              where id = ${first!.id}`;
    expect(row?.total).toBe("3000000000");
  });
});

describe("split_mode (BR20.7)", () => {
  const tx = (kind: string, splitMode: string | null, categoryId: string) =>
    admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                       author_membership_id, idempotency_key, split_mode)
          values (${casa.organizerId}, ${kind}, 100, ${categoryId}, current_date,
                  ${ana.membershipId}, ${randomUUID()}, ${splitMode})`;

  it("only split or individual, on an expense; an income is refused (intent 261206 BR4.1)", async () => {
    // Intent 261206, U3 (BR8.4): the bridge recomputes split_mode from ownership, so a value
    // outside the domain no longer reaches the check: it becomes "Só minha" (individual).
    const [bridged] = await admin<{ ownership: string; split_mode: string }[]>`
      insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                   author_membership_id, idempotency_key, split_mode)
      values (${casa.organizerId}, 'expense', 100, ${casa.categoryId}, current_date,
              ${ana.membershipId}, ${randomUUID()}, 'half')
      returning ownership, split_mode`;
    expect(bridged).toEqual({ ownership: "author", split_mode: "individual" });
    await expectDbError(tx("income", "split", casa.categoryId), SQLSTATE.checkViolation);
    await expectDbError(tx("income", null, casa.categoryId), SQLSTATE.checkViolation);
    await tx("expense", "individual", casa.categoryId);
    await tx("expense", null, casa.categoryId);
    await expectDbError(
      admin`insert into app.recurring_series (organizer_id, kind, amount_cents, category_id,
                                              day_of_month, start_month, last_materialized_month,
                                              author_membership_id, split_mode)
            values (${casa.organizerId}, 'income', 100, ${casa.categoryId}, 1, ${month}, ${month},
                    ${ana.membershipId}, 'split')`,
      SQLSTATE.checkViolation,
    );
    const [card] = await admin<{ id: string }[]>`
      insert into app.card (person_id, name, closing_day) values (${ana.person.id}, 'Nubank', 5)
      returning id`;
    const purchase = (splitMode: string) =>
      admin`insert into app.installment_purchase (organizer_id, total_amount_cents,
                                                  installment_count, card_id, purchased_on,
                                                  first_installment_month, category_id,
                                                  author_membership_id, closing_day_used,
                                                  idempotency_key, split_mode)
            values (${casa.organizerId}, 200, 2, ${card!.id}, current_date, ${month},
                    ${casa.categoryId}, ${ana.membershipId}, 5, ${randomUUID()}, ${splitMode})
            returning ownership, split_mode`;
    // The same bridge in the purchase (U3, BR8.4).
    expect([...(await purchase("half")), ...(await purchase("split"))]).toEqual([
      { ownership: "author", split_mode: "individual" },
      { ownership: "split", split_mode: "split" },
    ]);
  });
});
