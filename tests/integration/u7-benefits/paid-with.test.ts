import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError } from "../support/db";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";
import { arrangeCard } from "../support/ledger";
import { todaySp } from "../support/cards";
import {
  archiveAs,
  casaPaidAs,
  createBenefitAs,
  markOf,
  paidSeriesAs,
  personalPaidAs,
} from "../support/benefits";

// Intent 261206, U7 (AC6.2.3; BR2.1, BR2.4; NFR2.46, NFR3.54; contract 14): the trigger
// zz_paid_with_benefit_guard on app.transaction and app.recurring_series. The six cases of the
// functional design, who may change the mark (only the author, 42501 otherwise), the UPDATE only of
// split_mode that the ownership trigger turns into "Dividida" (23514), and the old expense of an
// archived benefit whose value still changes.
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let ana: SplitMember;
let rafa: SplitMember;
let anaVr: string;
let rafaVa: string;
let today: string;

beforeEach(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa"]);
  [ana, rafa] = casa.members as [SplitMember, SplitMember];
  today = await todaySp(admin);
  anaVr = await createBenefitAs(appServer, ana.person.id, "vr");
  rafaVa = await createBenefitAs(appServer, rafa.person.id, "va");
});

describe("the six cases of the functional design (BR2.1)", () => {
  it("another person's benefit is refused (23514)", async () => {
    await expectDbError(
      casaPaidAs(appServer, casa, ana, { benefitId: rafaVa, occurredOn: today }),
      "23514",
    );
  });

  it("an archived benefit is refused (23514)", async () => {
    await archiveAs(appServer, ana.person.id, anaVr);
    await expectDbError(
      casaPaidAs(appServer, casa, ana, { benefitId: anaVr, occurredOn: today }),
      "23514",
    );
  });

  it("a Dividida expense is refused (23514)", async () => {
    await expectDbError(
      casaPaidAs(appServer, casa, ana, { benefitId: anaVr, occurredOn: today, ownership: "split" }),
      "23514",
    );
  });

  it('a "Só de Rafa" expense is refused (23514)', async () => {
    await expectDbError(
      casaPaidAs(appServer, casa, ana, {
        benefitId: anaVr,
        occurredOn: today,
        ownership: "member",
        owner: rafa.membershipId,
      }),
      "23514",
    );
  });

  it("an expense on a card is refused (23514)", async () => {
    const cardId = await arrangeCard(appServer, ana.person);
    await expectDbError(
      casaPaidAs(appServer, casa, ana, { benefitId: anaVr, occurredOn: today, cardId }),
      "23514",
    );
  });

  it("Só minha in the Casa and an expense of her Pessoal are accepted (AC6.2.1, AC6.2.2)", async () => {
    const casaId = await casaPaidAs(appServer, casa, ana, {
      benefitId: anaVr,
      occurredOn: today,
      amountCents: 9_000,
    });
    const personalId = await personalPaidAs(appServer, ana, {
      benefitId: anaVr,
      occurredOn: today,
      amountCents: 6_000,
    });
    expect(await markOf(admin, "transaction", casaId)).toBe(anaVr);
    expect(await markOf(admin, "transaction", personalId)).toBe(anaVr);
  });

  it("a series follows the same rules (contract 14): Só minha accepted, another's benefit refused", async () => {
    const month = today.slice(0, 7);
    const seriesId = await paidSeriesAs(appServer, casa, ana, {
      startMonth: month,
      benefitId: anaVr,
    });
    expect(await markOf(admin, "recurring_series", seriesId)).toBe(anaVr);
    await expectDbError(
      paidSeriesAs(appServer, casa, ana, { startMonth: month, benefitId: rafaVa }),
      "23514",
    );
  });
});

describe("who may change the mark (NFR2.46, revision Major 2)", () => {
  let expenseId: string;
  beforeEach(async () => {
    expenseId = await casaPaidAs(appServer, casa, ana, { benefitId: anaVr, occurredOn: today });
  });

  it.each([
    ["takes it off", () => null],
    ["changes it to her own benefit", () => rafaVa],
  ])("another member who %s gets 42501", async (_label, mark) => {
    await expectDbError(
      asPerson(
        appServer,
        rafa.person.id,
        (tx) =>
          tx`update app.transaction set paid_with_benefit_id = ${mark()} where id = ${expenseId}`,
      ),
      "42501",
    );
    expect(await markOf(admin, "transaction", expenseId)).toBe(anaVr);
  });

  it("another member who puts Ana's benefit on Ana's unmarked expense gets 42501", async () => {
    const plain = await casaPaidAs(appServer, casa, ana, { benefitId: null, occurredOn: today });
    await expectDbError(
      asPerson(
        appServer,
        rafa.person.id,
        (tx) => tx`update app.transaction set paid_with_benefit_id = ${anaVr} where id = ${plain}`,
      ),
      "42501",
    );
  });

  it("another member who changes split_mode gets 23514: the expense would become Dividida", async () => {
    await expectDbError(
      asPerson(
        appServer,
        rafa.person.id,
        (tx) => tx`update app.transaction set split_mode = 'split' where id = ${expenseId}`,
      ),
      "23514",
    );
  });

  it("the author takes the mark off herself, and the expense goes back to the Divisão rules", async () => {
    await asPerson(
      appServer,
      ana.person.id,
      (tx) => tx`update app.transaction set paid_with_benefit_id = null, ownership = 'split'
                 where id = ${expenseId}`,
    );
    expect(await markOf(admin, "transaction", expenseId)).toBeNull();
  });
});

describe("what keeps working", () => {
  it("an INSERT only with split_mode and without a benefit is accepted (previous delivery)", async () => {
    const id = await asPerson(appServer, ana.person.id, async (tx) => {
      const [row] = await tx<{ id: string }[]>`
        insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                     author_membership_id, idempotency_key, split_mode)
        values (${casa.organizerId}, 'expense', 1000, ${casa.categoryId}, ${today},
                ${ana.membershipId}, gen_random_uuid(), 'split')
        returning id`;
      return row!.id;
    });
    expect(await markOf(admin, "transaction", id)).toBeNull();
  });

  it("the value, date and description of an old expense of an archived benefit still change (NFR3.54)", async () => {
    const id = await casaPaidAs(appServer, casa, ana, { benefitId: anaVr, occurredOn: today });
    await archiveAs(appServer, ana.person.id, anaVr);
    const changed = await asPerson(appServer, ana.person.id, async (tx) => {
      const result = await tx`update app.transaction
                              set amount_cents = 7000, description = 'Almoço', occurred_on = ${today}
                              where id = ${id}`;
      return result.count;
    });
    expect(changed).toBe(1);
    // Changing the ownership of it, on the other hand, needs the Pago com changed first (BR2.4).
    await expectDbError(
      asPerson(
        appServer,
        ana.person.id,
        (tx) => tx`update app.transaction set ownership = 'split' where id = ${id}`,
      ),
      "23514",
    );
  });
});
