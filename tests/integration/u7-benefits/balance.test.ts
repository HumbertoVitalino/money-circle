import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson } from "../support/db";
import { shareInputsAs } from "../support/balance";
import { todaySp } from "../support/cards";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";
import { dirtyMarksOf } from "../support/savings";
import { casaPaidAs, createBenefitAs, personalPaidAs } from "../support/benefits";

// Intent 261206, U7 (BR2.3, BR2.6; NFR3.50, NFR3.56): an expense paid with a benefit counts zero in
// app.my_share_inputs, in the Pessoal and in the Casa, and changing the "Pago com" of an expense
// marks the person's balance from the month of the expense in app.balance_dirty_log.
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let ana: SplitMember;
let today: string;
let month: string;
let vr: string;

beforeEach(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa"]);
  [ana] = casa.members as [SplitMember];
  today = await todaySp(admin);
  month = today.slice(0, 7);
  vr = await createBenefitAs(appServer, ana.person.id, "vr");
});

function totalOf(rows: { amount_cents: number; organizer_id: string }[], organizerId: string) {
  return rows
    .filter((r) => r.organizer_id === organizerId)
    .reduce((sum, r) => sum + r.amount_cents, 0);
}

describe("app.my_share_inputs (NFR3.50)", () => {
  it("leaves out the R$ 60,00 of the Pessoal and the R$ 90,00 of the Casa paid with the VR (AC6.2.1, AC6.2.2)", async () => {
    const personal = ana.person.space.organizerId;
    const before = await shareInputsAs(appServer, ana.person.id, month, month);
    await personalPaidAs(appServer, ana, { benefitId: vr, occurredOn: today, amountCents: 6_000 });
    await casaPaidAs(appServer, casa, ana, {
      benefitId: vr,
      occurredOn: today,
      amountCents: 9_000,
    });
    const after = await shareInputsAs(appServer, ana.person.id, month, month);
    expect(totalOf(after, personal)).toBe(totalOf(before, personal));
    expect(totalOf(after, casa.organizerId)).toBe(totalOf(before, casa.organizerId));
  });

  it("the same expense without the mark counts in full", async () => {
    const before = await shareInputsAs(appServer, ana.person.id, month, month);
    await casaPaidAs(appServer, casa, ana, {
      benefitId: null,
      occurredOn: today,
      amountCents: 9_000,
    });
    const after = await shareInputsAs(appServer, ana.person.id, month, month);
    expect(totalOf(after, casa.organizerId) - totalOf(before, casa.organizerId)).toBe(9_000);
  });
});

describe("the invalidation of the balance (BR2.6, NFR3.56)", () => {
  it("changing only the Pago com marks the author's balance from the month of the expense", async () => {
    const expense = await casaPaidAs(appServer, casa, ana, { benefitId: vr, occurredOn: today });
    await admin`delete from app.balance_dirty_log where person_id = ${ana.person.id}`;
    await asPerson(
      appServer,
      ana.person.id,
      (tx) => tx`update app.transaction set paid_with_benefit_id = null where id = ${expense}`,
    );
    expect(await dirtyMarksOf(admin, ana.person.id)).toEqual([`${month}-01`]);
  });

  it("an update that changes nothing of the balance marks nothing", async () => {
    const expense = await casaPaidAs(appServer, casa, ana, { benefitId: vr, occurredOn: today });
    await admin`delete from app.balance_dirty_log where person_id = ${ana.person.id}`;
    await asPerson(
      appServer,
      ana.person.id,
      (tx) => tx`update app.transaction set description = 'Almoço' where id = ${expense}`,
    );
    expect(await dirtyMarksOf(admin, ana.person.id)).toEqual([]);
  });
});
