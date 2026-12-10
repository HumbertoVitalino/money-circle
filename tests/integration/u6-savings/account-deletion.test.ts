import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { deleteAccountFor } from "@/app/_server/account-use-cases";
import { closeDatabase } from "@/platform/db/client";
import { adminSql, appServerSql, asPerson, expectDbError } from "../support/db";
import { setWealthAs } from "../support/balance";
import { todaySp } from "../support/cards";
import { arrangeSplitCasa, type SplitMember } from "../support/income-split";
import { createBoxAs, moveAs } from "../support/savings";

// Intent 261206, U6 (BR3.3; NFR2.42, NFR3.47; AC7.2.1, AC7.2.3; ADR-018):
// app.delete_my_savings_on_account_deletion works only inside an account deletion and only on the
// caller's rows; it writes no mark in app.balance_dirty_log; a failure forced after it undoes
// everything; and the whole deletion, with the real registry (Savings (U6) right after
// PersonalBalance (U4)), leaves no row of app.savings_* of the person.
const admin = adminSql();
const appServer = appServerSql();

afterAll(async () => {
  await closeDatabase();
});

let ana: SplitMember;
let rafa: SplitMember;
let anaBox: string;
let rafaBox: string;

async function countsOf(personId: string) {
  const [row] = await admin<{ boxes: number; movements: number; marks: number }[]>`
    select (select count(*) from app.savings_box where person_id = ${personId})::int as boxes,
           (select count(*) from app.savings_movement where person_id = ${personId})::int as movements,
           (select count(*) from app.balance_dirty_log where person_id = ${personId})::int as marks`;
  return row!;
}

function deleteSavingsAs(personId: string, fail = false) {
  return asPerson(appServer, personId, async (tx) => {
    await tx`select set_config('app.account_deleting', 'on', true)`;
    await tx`select app.delete_my_savings_on_account_deletion()`;
    if (fail) throw new Error("forced in the middle");
  });
}

beforeEach(async () => {
  const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa"]);
  [ana, rafa] = casa.members as [SplitMember, SplitMember];
  const today = await todaySp(admin);
  for (const member of [ana, rafa]) {
    await setWealthAs(appServer, member.person.id, 100_000);
  }
  anaBox = await createBoxAs(appServer, ana.person.id, "Reserva", 1_000);
  rafaBox = await createBoxAs(appServer, rafa.person.id, "Reserva", 1_000);
  await createBoxAs(appServer, ana.person.id, "Viagem");
  await moveAs(appServer, ana.person.id, "invest", anaBox, { amountCents: 500, occurredOn: today });
  await moveAs(appServer, ana.person.id, "redeem", anaBox, { amountCents: 200, occurredOn: today });
  await moveAs(appServer, rafa.person.id, "invest", rafaBox, {
    amountCents: 500,
    occurredOn: today,
  });
  await admin`delete from app.balance_dirty_log
              where person_id in (${ana.person.id}, ${rafa.person.id})`;
});

describe("outside an account deletion (NFR2.42)", () => {
  it("is 42501 and changes nothing", async () => {
    await expectDbError(
      asPerson(
        appServer,
        ana.person.id,
        (tx) => tx`select app.delete_my_savings_on_account_deletion()`,
      ),
      "42501",
    );
    expect(await countsOf(ana.person.id)).toEqual({ boxes: 2, movements: 2, marks: 0 });
  });
});

describe("inside an account deletion (BR3.3, NFR3.47)", () => {
  it("deletes her movements and boxes, only hers, and marks no balance", async () => {
    await deleteSavingsAs(ana.person.id);
    expect(await countsOf(ana.person.id)).toEqual({ boxes: 0, movements: 0, marks: 0 });
    expect(await countsOf(rafa.person.id)).toEqual({ boxes: 1, movements: 1, marks: 0 });
  });

  it("a failure forced after it undoes everything", async () => {
    await expect(deleteSavingsAs(ana.person.id, true)).rejects.toThrow("forced in the middle");
    expect(await countsOf(ana.person.id)).toEqual({ boxes: 2, movements: 2, marks: 0 });
  });

  it("the whole deletion, with the registry, leaves nothing of app.savings_* (AC7.2.1, AC7.2.3)", async () => {
    const result = await deleteAccountFor(ana.person, { confirmation: "EXCLUIR" });
    expect(result).toEqual({ ok: true, value: { deleted: true } });
    expect(await countsOf(ana.person.id)).toEqual({ boxes: 0, movements: 0, marks: 0 });
    // Rafa's balance may be marked by the end of Ana's membership in the Casa, never by Savings.
    expect(await countsOf(rafa.person.id)).toMatchObject({ boxes: 1, movements: 1 });
  });
});
