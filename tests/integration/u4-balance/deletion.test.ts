import { beforeAll, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError } from "../support/db";
import { endMembershipAs, setWealthAs } from "../support/balance";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";

// Intent 261206, U4 (contract 15, ADR-018; BR8.4, NFR2.27, NFR3.33): the two deletion functions
// work only inside an account deletion and only on the caller's rows; in the order of ADR-018
// (Organizers' step (5), then PersonalBalance) they leave nothing that blocks the deletion of the
// profile, and a failure forced in the middle undoes everything. The whole use case path, with the
// subscribers, is in the "account deletion" block of this file, after the ports (Step 13).
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let rafa: SplitMember;
let ana: SplitMember;

async function countsOf(personId: string) {
  const [row] = await admin<{ wealth: number; exits: number }[]>`
    select (select count(*) from app.starting_wealth where person_id = ${personId})::int as wealth,
           (select count(*) from app.membership_exit where person_id = ${personId})::int as exits`;
  return row!;
}

beforeAll(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana"]);
  [rafa, ana] = casa.members as [SplitMember, SplitMember];
  await setWealthAs(appServer, ana.person.id, 10_000);
  await setWealthAs(appServer, rafa.person.id, 20_000);
  await endMembershipAs(appServer, ana, ana, "left");
});

describe("outside an account deletion (NFR2.27)", () => {
  it.each([
    "app.delete_my_starting_wealth_on_account_deletion",
    "app.delete_my_membership_exits_on_account_deletion",
  ])("%s gets 42501", async (name) => {
    await expectDbError(
      asPerson(appServer, ana.person.id, (tx) => tx.unsafe(`select ${name}()`)),
      "42501",
    );
    expect(await countsOf(ana.person.id)).toEqual({ wealth: 1, exits: 1 });
  });
});

describe("inside an account deletion (BR8.4, NFR3.33)", () => {
  it("a failure after both steps undoes everything", async () => {
    await expect(
      asPerson(appServer, ana.person.id, async (tx) => {
        await tx`select set_config('app.account_deleting', 'on', true)`;
        await tx`select app.delete_my_membership_exits_on_account_deletion()`;
        await tx`select app.delete_my_starting_wealth_on_account_deletion()`;
        throw new Error("forced in the middle");
      }),
    ).rejects.toThrow("forced in the middle");
    expect(await countsOf(ana.person.id)).toEqual({ wealth: 1, exits: 1 });
  });

  it("without the two steps, the profile cannot go: the references do not cascade", async () => {
    const rows = await admin<{ table: string; action: string }[]>`
      select conrelid::regclass::text as table, confdeltype::text as action
      from pg_constraint
      where contype = 'f' and confrelid = 'app.user_profile'::regclass
        and conrelid in ('app.starting_wealth'::regclass, 'app.membership_exit'::regclass)
      order by 1`;
    // 'a' = NO ACTION: the deletion of the profile fails while a row is left.
    expect(rows).toEqual([
      { table: "app.membership_exit", action: "a" },
      { table: "app.starting_wealth", action: "a" },
    ]);
  });

  it("in the order of ADR-018 they delete only the caller's rows", async () => {
    await asPerson(appServer, ana.person.id, async (tx) => {
      await tx`select set_config('app.account_deleting', 'on', true)`;
      await tx`select app.delete_my_membership_exits_on_account_deletion()`;
      await tx`select app.delete_my_starting_wealth_on_account_deletion()`;
    });
    expect(await countsOf(ana.person.id)).toEqual({ wealth: 0, exits: 0 });
    expect(await countsOf(rafa.person.id)).toEqual({ wealth: 1, exits: 0 });
  });

  it("repeating them finds nothing", async () => {
    await asPerson(appServer, ana.person.id, async (tx) => {
      await tx`select set_config('app.account_deleting', 'on', true)`;
      await tx`select app.delete_my_membership_exits_on_account_deletion()`;
      await tx`select app.delete_my_starting_wealth_on_account_deletion()`;
    });
    expect(await countsOf(ana.person.id)).toEqual({ wealth: 0, exits: 0 });
  });
});
