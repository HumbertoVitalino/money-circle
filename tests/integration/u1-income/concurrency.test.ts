import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, type Sql, type TxSql } from "../support/db";
import {
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  frozenMonthsOf,
  insertSource,
  lockProfile,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { arrangeCard, currentMonth, shiftMonth } from "../support/ledger";
import { arrangeInvitation, arrangeShared } from "../support/organizers";

// Intent 261206, U1 (BR1.4, BR2.8, NFR1.9, NFR3.5): a source created while a freeze runs enters
// whole before or whole after it; two creations at the 20th source count one after the other;
// a freeze running at the same time as an invitation acceptance and a card creation of a
// participant never deadlocks (`for no key update` against their `for key share`).
const admin = adminSql();
const appServer = appServerSql();
const second = appServerSql();

let month: string;
let past: string;
let casa: SplitCasa;
let ana: SplitMember;
let caio: SplitMember;

/** A promise and the function that settles it. */
function gate(): { wait: Promise<void>; open: () => void } {
  let open = () => {};
  const wait = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { wait, open };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Caio leaves and freezes, holding the transaction open until `release` opens. */
function leaveHolding(sql: Sql, frozen: () => void, release: Promise<void>): Promise<number> {
  return asPerson(sql, caio.person.id, async (tx) => {
    await tx`select app.end_membership(${caio.membershipId}::uuid, 'left')`;
    const [row] = await tx<{ frozen: number }[]>`
      select app.freeze_split_on_exit(${caio.membershipId}::uuid, 'left') as frozen`;
    frozen();
    await release;
    return row!.frozen;
  });
}

beforeEach(async () => {
  month = await currentMonth(admin);
  past = shiftMonth(month, -1);
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Caio"]);
  [ana, caio] = casa.members as [SplitMember, SplitMember];
  await backdateOrganizer(admin, casa.organizerId, past);
  await arrangeIncomes(appServer, casa, past, [100_000, 100_000]);
  await arrangeExpense(admin, casa, { month: past, amountCents: 10_000 });
});

describe("a source written during a freeze (BR2.8)", () => {
  it("waits for the freeze and lands after it", async () => {
    const frozen = gate();
    const release = gate();
    const freezing = leaveHolding(appServer, frozen.open, release.wait);
    await frozen.wait;
    const writing = asPerson(second, ana.person.id, (tx) =>
      insertSource(tx, ana.person.id, { startMonth: past, amountCents: 300_000, name: "Bico" }),
    );
    await sleep(300);
    release.open();
    expect(await freezing).toBe(1);
    await writing;
    const [snapshot] = await frozenMonthsOf(admin, casa.organizerId);
    expect(snapshot!.shares.map((s) => s.shareCents)).toEqual([5_000, 5_000]);
  });

  it("a write that took the lock first enters the freeze whole", async () => {
    const locked = gate();
    const release = gate();
    const writing = asPerson(second, ana.person.id, async (tx) => {
      await insertSource(tx, ana.person.id, { startMonth: past, amountCents: 300_000 });
      locked.open();
      await release.wait;
    });
    await locked.wait;
    const freezing = asPerson(appServer, caio.person.id, async (tx) => {
      await tx`select app.end_membership(${caio.membershipId}::uuid, 'left')`;
      const [row] = await tx<{ frozen: number }[]>`
        select app.freeze_split_on_exit(${caio.membershipId}::uuid, 'left') as frozen`;
      return row!.frozen;
    });
    await sleep(300);
    release.open();
    await writing;
    expect(await freezing).toBe(1);
    const [snapshot] = await frozenMonthsOf(admin, casa.organizerId);
    // Ana 400,00 against Caio 100,00.
    expect(snapshot!.shares.map((s) => s.shareCents)).toEqual([8_000, 2_000]);
  });
});

describe("the limit of 20 open sources (BR1.4, NFR1.9)", () => {
  /** The repository's creation: the lock, the count of open sources, then the write. */
  async function create(tx: TxSql, personId: string): Promise<boolean> {
    await lockProfile(tx, personId);
    const [row] = await tx<{ open: number }[]>`
      select count(*)::int as open from app.income_source
      where end_month is null or end_month >= ${`${month}-01`}::date`;
    if (row!.open >= 20) return false;
    await insertSource(tx, personId, { startMonth: month, amountCents: 1_000 });
    return true;
  }

  it("two simultaneous creations of the 20th source count one after the other", async () => {
    const person = ana.person.id;
    for (let i = 0; i < 17; i += 1) {
      await asPerson(appServer, person, (tx) =>
        insertSource(tx, person, { startMonth: month, amountCents: 1_000 }),
      );
    }
    // Ana already had 1 source: 18 open, plus 2 at the same time would fit; 3 would not.
    const results = await Promise.all([
      asPerson(appServer, person, (tx) => create(tx, person)),
      asPerson(second, person, (tx) => create(tx, person)),
      asPerson(second, person, (tx) => create(tx, person)),
    ]);
    expect(results.filter(Boolean)).toHaveLength(2);
    const [row] = await admin<{ open: number }[]>`
      select count(*)::int as open from app.income_source where person_id = ${person}`;
    expect(row?.open).toBe(20);
  });
});

describe("no deadlock with key share (NFR3.5)", () => {
  it("a participant accepts an invitation and creates a card while a freeze holds", async () => {
    const other = await arrangeShared(appServer, caio.person, "Trabalho");
    const invitation = await arrangeInvitation(admin, {
      organizerId: other.organizerId,
      invitedByMembershipId: other.ownerMembershipId,
      email: ana.person.email,
    });
    const frozen = gate();
    const release = gate();
    const freezing = leaveHolding(appServer, frozen.open, release.wait);
    await frozen.wait;

    const work = Promise.all([
      asPerson(
        second,
        ana.person.id,
        (tx) => tx`select app.accept_invitation(${invitation.tokenHash})`,
      ),
      arrangeCard(second, ana.person),
    ]);
    const outcome = await Promise.race([
      work.then(() => "done"),
      sleep(5_000).then(() => "blocked"),
    ]);
    release.open();
    expect(outcome).toBe("done");
    expect(await freezing).toBe(1);
  });
});
