import { afterAll, describe, expect, it } from "vitest";
import { deleteAccount } from "@/account/application/delete-account";
import { createAccountDeletionRepository } from "@/account/infrastructure/account-deletion-repository";
import { deleteAccountFor } from "@/app/_server/account-use-cases";
import { closeDatabase } from "@/platform/db/client";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { createEventBus, subscribe } from "@/platform/events/bus";
import { SUBSCRIPTIONS } from "@/platform/events/registry";
import { adminSql, appServerSql, asPerson, expectDbError, SQLSTATE } from "../support/db";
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
import { arrangeMember } from "../support/organizers";

// Intent 261206, U1 (AC7.2.1, AC7.2.3, BR5.4, NFR3.3, NFR3.4, ADR-018): the account deletion of a
// person with two shared memberships and the month still open, through the real registry. Every
// MembershipEnded freezes its organizer's ready months with her profile income before
// PersonalIncome deletes her sources; a failure forced after the first freeze undoes everything.
const admin = adminSql();
const appServer = appServerSql();

afterAll(async () => {
  await closeDatabase();
});

interface World {
  month: string;
  past: string;
  ana: SplitMember;
  casa: SplitCasa;
  viagem: SplitCasa;
  anaInViagem: SplitMember;
}

/**
 * Ana owns "Casa" with Beto and is a member of Caio's organizer; both were created last month,
 * everyone gave the consent and has a profile source since then, and both have split expenses
 * last month and in the current one (the open month).
 */
async function arrangeWorld(): Promise<World> {
  const month = await currentMonth(admin);
  const past = shiftMonth(month, -1);
  const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
  const viagem = await arrangeSplitCasa(appServer, admin, ["Caio"]);
  const ana = casa.members[0]!;
  const anaInViagem = {
    person: ana.person,
    membershipId: await arrangeMember(admin, viagem.organizerId, ana.person),
  };
  viagem.members.push(anaInViagem);
  for (const organizer of [casa, viagem]) {
    await backdateOrganizer(admin, organizer.organizerId, past);
    for (const member of organizer.members) await giveConsent(appServer, organizer, member);
    await arrangeExpense(admin, organizer, { month: past, amountCents: 10_000 });
    await arrangeExpense(admin, organizer, { month, amountCents: 5_000, day: 1 });
  }
  await addSource(appServer, ana, { startMonth: past, amountCents: 300_000 });
  await addSource(appServer, casa.members[1]!, { startMonth: past, amountCents: 200_000 });
  await addSource(appServer, viagem.members[0]!, { startMonth: past, amountCents: 100_000 });
  return { month, past, ana, casa, viagem, anaInViagem };
}

async function sourcesOf(personId: string): Promise<number> {
  const [row] = await admin<{ sources: number }[]>`
    select count(*)::int as sources from app.income_source where person_id = ${personId}`;
  return row!.sources;
}

const sharesOf = (frozen: Awaited<ReturnType<typeof frozenMonthsOf>>) =>
  frozen.map((f) => [f.month, f.reason, f.total, f.shares.map((s) => s.shareCents)]);

describe("account deletion with two memberships (AC7.2.1, NFR3.4)", () => {
  it("freezes the ready months of both organizers with her income, then deletes her sources", async () => {
    const w = await arrangeWorld();

    expect(await deleteAccountFor(w.ana.person, { confirmation: "EXCLUIR" })).toEqual({
      ok: true,
      value: { deleted: true },
    });

    // Casa: Ana 300.000 and Beto 200.000 (60% / 40%), the closed month and the open one.
    expect(sharesOf(await frozenMonthsOf(admin, w.casa.organizerId))).toEqual([
      [w.past, "account-deleted", 10_000, [6_000, 4_000]],
      [w.month, "account-deleted", 5_000, [3_000, 2_000]],
    ]);
    // Caio's organizer: Ana 300.000 and Caio 100.000 (75% / 25%).
    const viagem = await frozenMonthsOf(admin, w.viagem.organizerId);
    expect(sharesOf(viagem)).toEqual([
      [w.past, "account-deleted", 10_000, [7_500, 2_500]],
      [w.month, "account-deleted", 5_000, [3_750, 1_250]],
    ]);
    expect(viagem[0]!.shares[0]!.membershipId).toBe(w.anaInViagem.membershipId);
    // Her sources are gone; the others keep theirs (ADR-016).
    expect(await sourcesOf(w.ana.person.id)).toBe(0);
    expect(await sourcesOf(w.casa.members[1]!.person.id)).toBe(1);
    expect(await sourcesOf(w.viagem.members[0]!.person.id)).toBe(1);
  });
});

describe("app.delete_my_income_on_account_deletion (contract 15, BR5.4)", () => {
  async function arrangeTwo() {
    const month = await currentMonth(admin);
    const past = shiftMonth(month, -1);
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
    const [ana, beto] = casa.members as [SplitMember, SplitMember];
    const anaSources = [
      await addSource(appServer, ana, { startMonth: past, amountCents: 300_000 }),
      await addSource(appServer, ana, { startMonth: month, amountCents: 1_000, name: "Bico" }),
    ];
    // A second amount row of Ana's first source, and one source of Beto.
    await admin`insert into app.income_source_amount (source_id, from_month, amount_cents)
                values (${anaSources[0]!}, ${`${month}-01`}, 350000)`;
    const betoSources = [
      await addSource(appServer, beto, { startMonth: past, amountCents: 200_000 }),
    ];
    return { ana, beto, anaSources, betoSources };
  }

  async function rowsOf(sourceIds: string[]): Promise<{ sources: number; amounts: number }> {
    const [row] = await admin<{ sources: number; amounts: number }[]>`
      select
        (select count(*)::int from app.income_source where id = any(${sourceIds}::uuid[]))
          as sources,
        (select count(*)::int from app.income_source_amount
          where source_id = any(${sourceIds}::uuid[])) as amounts`;
    return row!;
  }

  it("is refused with 42501 outside an account deletion, deleting nothing", async () => {
    const w = await arrangeTwo();
    await expectDbError(
      asPerson(
        appServer,
        w.ana.person.id,
        (tx) => tx`select app.delete_my_income_on_account_deletion()`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    expect(await rowsOf(w.anaSources)).toEqual({ sources: 2, amounts: 3 });
    expect(await rowsOf(w.betoSources)).toEqual({ sources: 1, amounts: 1 });
  });

  it("inside an account deletion deletes only the caller's sources and amounts", async () => {
    const w = await arrangeTwo();
    await asPerson(appServer, w.ana.person.id, async (tx) => {
      await tx`select set_config('app.account_deleting', 'on', true)`;
      await tx`select app.delete_my_income_on_account_deletion()`;
      // Repeating it in the same deletion finds nothing.
      await tx`select app.delete_my_income_on_account_deletion()`;
    });
    expect(await rowsOf(w.anaSources)).toEqual({ sources: 0, amounts: 0 });
    expect(await rowsOf(w.betoSources)).toEqual({ sources: 1, amounts: 1 });
  });
});

describe("a failure forced after the first freeze (AC7.2.3, NFR3.3)", () => {
  it("undoes the whole deletion: no frozen month, the memberships and the sources stay", async () => {
    const w = await arrangeWorld();
    let ended = 0;
    // The real subscribers, plus one that fails right after the first MembershipEnded froze.
    const failing = createEventBus<PersonTx>([
      ...SUBSCRIPTIONS,
      subscribe<PersonTx, "MembershipEnded">(
        "MembershipEnded",
        "Forced failure (test)",
        async () => {
          ended += 1;
          if (ended === 1) throw new Error("forced after the first freeze");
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
    ).rejects.toThrow("forced after the first freeze");

    expect(ended).toBe(1);
    expect(await frozenMonthsOf(admin, w.casa.organizerId)).toEqual([]);
    expect(await frozenMonthsOf(admin, w.viagem.organizerId)).toEqual([]);
    const memberships = await admin<{ status: string }[]>`
      select status from app.membership where person_id = ${w.ana.person.id} and organizer_id in
        (${w.casa.organizerId}, ${w.viagem.organizerId})`;
    expect(memberships.map((m) => m.status)).toEqual(["active", "active"]);
    expect(await sourcesOf(w.ana.person.id)).toBe(1);
    const [profile] = await admin`select 1 as found from app.user_profile
                                  where person_id = ${w.ana.person.id}`;
    expect(profile).toEqual({ found: 1 });
  });
});
