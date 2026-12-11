import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { deleteAccountFor } from "@/app/_server/account-use-cases";
import { closeDatabase } from "@/platform/db/client";
import { adminSql, appServerSql, asPerson, expectDbError } from "../support/db";
import { todaySp } from "../support/cards";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";
import { casaPaidAs, createBenefitAs, markOf, paidSeriesAs, rechargeAs } from "../support/benefits";

// Intent 261206, U7 (BR4.3; NFR2.49, NFR3.55; AC7.2.1, AC7.2.3; ADR-018):
// app.delete_my_benefits_on_account_deletion works only inside an account deletion and only on
// the caller's rows: the recharges, then the benefits; the expenses and series paid with them keep
// existing, with the mark emptied by the database (`on delete set null`), "Só minha" of their
// author. A failure forced after it undoes everything; the whole deletion, with the real registry
// (Benefits (U7) right after Savings (U6)), leaves no row of app.benefit* of the person.
const admin = adminSql();
const appServer = appServerSql();

afterAll(async () => {
  await closeDatabase();
});

let casa: SplitCasa;
let ana: SplitMember;
let rafa: SplitMember;
let anaExpense: string;
let anaSeries: string;

async function countsOf(personId: string) {
  const [row] = await admin<{ benefits: number; recharges: number }[]>`
    select (select count(*) from app.benefit where person_id = ${personId})::int as benefits,
           (select count(*) from app.benefit_recharge where person_id = ${personId})::int
             as recharges`;
  return row!;
}

function deleteBenefitsAs(personId: string, fail = false) {
  return asPerson(appServer, personId, async (tx) => {
    await tx`select set_config('app.account_deleting', 'on', true)`;
    await tx`select app.delete_my_benefits_on_account_deletion()`;
    if (fail) throw new Error("forced in the middle");
  });
}

beforeEach(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa"]);
  [ana, rafa] = casa.members as [SplitMember, SplitMember];
  const today = await todaySp(admin);
  const anaVr = await createBenefitAs(appServer, ana.person.id, "vr");
  await createBenefitAs(appServer, ana.person.id, "va");
  const rafaVr = await createBenefitAs(appServer, rafa.person.id, "vr");
  await rechargeAs(appServer, ana.person.id, anaVr, { amountCents: 80_000, rechargedOn: today });
  await rechargeAs(appServer, rafa.person.id, rafaVr, { amountCents: 50_000, rechargedOn: today });
  anaExpense = await casaPaidAs(appServer, casa, ana, { benefitId: anaVr, occurredOn: today });
  anaSeries = await paidSeriesAs(appServer, casa, ana, {
    startMonth: today.slice(0, 7),
    benefitId: anaVr,
  });
});

describe("outside an account deletion (NFR2.49)", () => {
  it("is 42501 and changes nothing", async () => {
    await expectDbError(
      asPerson(
        appServer,
        ana.person.id,
        (tx) => tx`select app.delete_my_benefits_on_account_deletion()`,
      ),
      "42501",
    );
    expect(await countsOf(ana.person.id)).toEqual({ benefits: 2, recharges: 1 });
  });
});

describe("inside an account deletion (BR4.3, NFR3.55)", () => {
  it("deletes her recharges and benefits, only hers, and empties the marks of the Ledger", async () => {
    await deleteBenefitsAs(ana.person.id);
    expect(await countsOf(ana.person.id)).toEqual({ benefits: 0, recharges: 0 });
    expect(await countsOf(rafa.person.id)).toEqual({ benefits: 1, recharges: 1 });
    expect(await markOf(admin, "transaction", anaExpense)).toBeNull();
    expect(await markOf(admin, "recurring_series", anaSeries)).toBeNull();
    const [row] = await admin<{ ownership: string }[]>`
      select ownership from app.transaction where id = ${anaExpense}`;
    expect(row).toEqual({ ownership: "author" });
  });

  it("a failure forced after it undoes everything", async () => {
    await expect(deleteBenefitsAs(ana.person.id, true)).rejects.toThrow("forced in the middle");
    expect(await countsOf(ana.person.id)).toEqual({ benefits: 2, recharges: 1 });
    expect(await markOf(admin, "transaction", anaExpense)).not.toBeNull();
  });

  it("the whole deletion, with the registry, leaves nothing of app.benefit* (AC7.2.1, AC7.2.3)", async () => {
    const result = await deleteAccountFor(ana.person, { confirmation: "EXCLUIR" });
    expect(result).toEqual({ ok: true, value: { deleted: true } });
    expect(await countsOf(ana.person.id)).toEqual({ benefits: 0, recharges: 0 });
    expect(await countsOf(rafa.person.id)).toEqual({ benefits: 1, recharges: 1 });
    // The Casa keeps Ana's expense, without the mark (Q7).
    expect(await markOf(admin, "transaction", anaExpense)).toBeNull();
  });
});
