import { afterAll, describe, expect, it } from "vitest";
import { deleteAccount } from "@/account/application/delete-account";
import { createAccountDeletionRepository } from "@/account/infrastructure/account-deletion-repository";
import { deleteAccountFor } from "@/app/_server/account-use-cases";
import { closeDatabase } from "@/platform/db/client";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { createEventBus, subscribe } from "@/platform/events/bus";
import { SUBSCRIPTIONS } from "@/platform/events/registry";
import { adminSql, appServerSql, asPerson } from "../support/db";
import { addOneOff, adjustSource, incomeRowsOf } from "../support/income-adjustments";
import {
  addSource,
  arrangeExpense,
  arrangeSplitCasa,
  backdateOrganizer,
  frozenMonthsOf,
  giveConsent,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";

// Intent 261206, U2 (AC7.2.1, AC7.2.3, BR4.3, NFR2.11, NFR3.11): the account deletion also deletes
// the person's month adjustments and one-off incomes and keeps the other person's; the freeze of
// the open month uses her adjustment of that moment; a failure forced in the middle undoes
// everything, adjustments and one-offs included.
const admin = adminSql();
const appServer = appServerSql();

afterAll(async () => {
  await closeDatabase();
});

interface World {
  month: string;
  past: string;
  casa: SplitCasa;
  ana: SplitMember;
  beto: SplitMember;
}

/** Ana and Beto in "Casa" since last month, each with a source, an adjustment and a one-off. */
async function arrangeWorld(): Promise<World> {
  const month = await currentMonth(admin);
  const past = shiftMonth(month, -1);
  const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
  const [ana, beto] = casa.members as [SplitMember, SplitMember];
  await backdateOrganizer(admin, casa.organizerId, past);
  for (const member of casa.members) await giveConsent(appServer, casa, member);
  await arrangeExpense(admin, casa, { month: past, amountCents: 10_000 });
  await arrangeExpense(admin, casa, { month, amountCents: 5_000, day: 1 });
  for (const [member, cents] of [
    [ana, 300_000],
    [beto, 200_000],
  ] as const) {
    const source = await addSource(appServer, member, { startMonth: past, amountCents: cents });
    await adjustSource(appServer, member, source, month, cents / 2);
    await adjustSource(appServer, member, source, past, 0);
    await addOneOff(appServer, member, { receivedOn: `${month}-01`, amountCents: 1_000 });
  }
  // Ana's adjustment of the open month: 150.000 → 300.000 against Beto's 100.000.
  const [anaSource] = await admin<{ id: string }[]>`
    select id from app.income_source where person_id = ${ana.person.id}`;
  await adjustSource(appServer, ana, anaSource!.id, month, 300_000);
  return { month, past, casa, ana, beto };
}

describe("account deletion (AC7.2.1, BR4.3, NFR2.11)", () => {
  it("deletes her adjustments and one-offs, keeps Beto's, and freezes with her adjustment", async () => {
    const w = await arrangeWorld();
    expect(await incomeRowsOf(admin, w.ana.person.id)).toEqual({ adjustments: 2, oneOffs: 1 });

    expect(await deleteAccountFor(w.ana.person, { confirmation: "EXCLUIR" })).toEqual({
      ok: true,
      value: { deleted: true },
    });

    expect(await incomeRowsOf(admin, w.ana.person.id)).toEqual({ adjustments: 0, oneOffs: 0 });
    expect(await incomeRowsOf(admin, w.beto.person.id)).toEqual({ adjustments: 2, oneOffs: 1 });
    // The open month freezes with the adjustments: Ana 300.000, Beto 100.000 (75% / 25%); the
    // closed month, where both were adjusted to zero, is not frozen (BR3.6).
    const frozen = await frozenMonthsOf(admin, w.casa.organizerId);
    expect(frozen.map((f) => [f.month, f.shares.map((s) => s.shareCents)])).toEqual([
      [w.month, [3_750, 1_250]],
    ]);
  });

  it("inside an account deletion the function deletes only the caller's rows", async () => {
    const w = await arrangeWorld();
    await asPerson(appServer, w.ana.person.id, async (tx) => {
      await tx`select set_config('app.account_deleting', 'on', true)`;
      await tx`select app.delete_my_income_on_account_deletion()`;
    });
    expect(await incomeRowsOf(admin, w.ana.person.id)).toEqual({ adjustments: 0, oneOffs: 0 });
    expect(await incomeRowsOf(admin, w.beto.person.id)).toEqual({ adjustments: 2, oneOffs: 1 });
  });
});

describe("a failure forced in the middle (AC7.2.3, NFR3.11)", () => {
  it("undoes everything: her adjustments and one-offs stay", async () => {
    const w = await arrangeWorld();
    const failing = createEventBus<PersonTx>([
      ...SUBSCRIPTIONS,
      subscribe<PersonTx, "MembershipEnded">(
        "MembershipEnded",
        "Forced failure (test)",
        async () => {
          throw new Error("forced in the middle");
        },
      ),
    ]);

    await expect(
      withPersonTransaction(w.ana.person, (tx) =>
        deleteAccount(
          { confirmation: "EXCLUIR" },
          {
            personId: w.ana.person.id,
            deletion: createAccountDeletionRepository(tx),
            publish: (event) => failing.publish(tx, event),
          },
        ),
      ),
    ).rejects.toThrow("forced in the middle");

    expect(await incomeRowsOf(admin, w.ana.person.id)).toEqual({ adjustments: 2, oneOffs: 1 });
    expect(await frozenMonthsOf(admin, w.casa.organizerId)).toEqual([]);
  });
});
