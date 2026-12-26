import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, type TxSql } from "../support/db";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";
import { currentMonth } from "../support/ledger";
import { recordAs, seriesAs, stateOf } from "../support/ownership";

// Intent 261206, U3 (NFR3.15 to NFR3.17): two connections at once. The first one takes its locks
// and keeps its transaction open for a moment; the second one starts only after that, waits, and
// sees the committed result. Every pair ends without a deadlock.
const admin = adminSql();
const first = appServerSql();
const second = appServerSql();

let casa: SplitCasa;
let ana: SplitMember;
let beto: SplitMember;

beforeEach(async () => {
  casa = await arrangeSplitCasa(first, admin, ["Ana", "Beto", "Caio"]);
  [ana, beto] = casa.members as [SplitMember, SplitMember];
});

const HOLD_MS = 600;

/**
 * Runs `work` as `member` on the first connection and keeps the transaction open for HOLD_MS.
 * `locked` resolves once `work` is done, so the second connection starts after the locks.
 */
function holding<T>(member: SplitMember, work: (tx: TxSql) => Promise<T>) {
  let signal: () => void = () => {};
  const locked = new Promise<void>((resolve) => {
    signal = resolve;
  });
  const done = asPerson(first, member.person.id, async (tx) => {
    const value = await work(tx);
    signal();
    await new Promise((resolve) => setTimeout(resolve, HOLD_MS));
    return value;
  });
  return { locked, done };
}

/** The outcome of a promise: its value, or the SQLSTATE and hint of its error. */
async function outcome<T>(promise: Promise<T>) {
  try {
    return { value: await promise };
  } catch (error) {
    const { code, hint } = error as { code?: string; hint?: string };
    return { code, hint };
  }
}

function answer(tx: TxSql, kind: string, id: string, value: string, revision: number) {
  return tx`select app.answer_expense_confirmation(${kind}, ${id}::uuid, ${value}, ${revision}::integer)`;
}

describe("two answers at once (NFR3.15)", () => {
  it("the second one waits and gets 40001 (answered)", async () => {
    const id = await recordAs(first, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    const a = holding(beto, (tx) => answer(tx, "transaction", id, "confirmed", 0));
    await a.locked;
    const b = outcome(
      asPerson(second, beto.person.id, (tx) => answer(tx, "transaction", id, "refused", 0)),
    );
    await a.done;
    expect(await b).toEqual({ code: "40001", hint: "answered" });
    expect((await stateOf(admin, "transaction", id)).status).toBe("confirmed");
  });
});

describe("an edit and an answer at once (NFR3.16 b)", () => {
  it("edit first: the answer at the old revision gets 40001 (stale)", async () => {
    const id = await recordAs(first, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    const a = holding(
      ana,
      (tx) => tx`update app.transaction set amount_cents = 4_200 where id = ${id}`,
    );
    await a.locked;
    const b = outcome(
      asPerson(second, beto.person.id, (tx) => answer(tx, "transaction", id, "confirmed", 0)),
    );
    await a.done;
    expect(await b).toEqual({ code: "40001", hint: "stale" });
    expect(await stateOf(admin, "transaction", id)).toMatchObject({
      status: "pending",
      revision: 1,
    });
  });

  it("answer first: the edit waits, then reopens the confirmed expense", async () => {
    const id = await recordAs(first, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    const a = holding(beto, (tx) => answer(tx, "transaction", id, "confirmed", 0));
    await a.locked;
    const b = outcome(
      asPerson(
        second,
        ana.person.id,
        (tx) => tx`update app.transaction set amount_cents = 4_300 where id = ${id}`,
      ),
    );
    await a.done;
    expect(await b).toHaveProperty("value");
    expect(await stateOf(admin, "transaction", id)).toMatchObject({
      status: "pending",
      revision: 1,
    });
  });
});

describe("naming and leaving at once (NFR3.17)", () => {
  it("exit first: the write waits and gets 22023", async () => {
    const a = holding(beto, async (tx) => {
      await tx`select app.end_membership(${beto.membershipId}::uuid, 'left')`;
      await tx`select app.refuse_pending_on_exit(${beto.membershipId}::uuid)`;
    });
    await a.locked;
    const b = outcome(
      recordAs(second, admin, casa, ana, { ownership: "member", owner: beto.membershipId }),
    );
    await a.done;
    expect(await b).toMatchObject({ code: "22023" });
  });

  it("write first: the exit waits, then refuses the new expense", async () => {
    const month = await currentMonth(admin);
    let id = "";
    const a = holding(ana, async (tx) => {
      id = randomUUID();
      await tx`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id,
                                            occurred_on, author_membership_id, idempotency_key,
                                            ownership, owner_membership_id)
               values (${id}, ${casa.organizerId}, 'expense', 100, ${casa.categoryId},
                       ${`${month}-10`}, ${ana.membershipId}, ${randomUUID()}, 'member',
                       ${beto.membershipId})`;
    });
    await a.locked;
    const b = outcome(
      asPerson(second, beto.person.id, async (tx) => {
        await tx`select app.end_membership(${beto.membershipId}::uuid, 'left')`;
        const [row] = await tx<{ n: number }[]>`
          select app.refuse_pending_on_exit(${beto.membershipId}::uuid) as n`;
        return row!.n;
      }),
    );
    await a.done;
    expect(await b).toEqual({ value: 1 });
    expect((await stateOf(admin, "transaction", id)).status).toBe("refused");
  });
});

describe("an answer to a group and an exit at once (NFR3.15, no deadlock)", () => {
  it("both finish; the exit finds nothing left to refuse", async () => {
    const month = await currentMonth(admin);
    const seriesId = await seriesAs(first, casa, ana, {
      startMonth: month,
      ownership: "member",
      owner: beto.membershipId,
    });
    const a = holding(beto, (tx) => answer(tx, "series", seriesId, "confirmed", 0));
    await a.locked;
    const b = outcome(
      asPerson(second, beto.person.id, async (tx) => {
        await tx`select app.end_membership(${beto.membershipId}::uuid, 'left')`;
        const [row] = await tx<{ n: number }[]>`
          select app.refuse_pending_on_exit(${beto.membershipId}::uuid) as n`;
        return row!.n;
      }),
    );
    await a.done;
    // The confirmed series is refused at the exit (Q2).
    expect(await b).toEqual({ value: 1 });
    expect((await stateOf(admin, "recurring_series", seriesId)).status).toBe("refused");
  });
});
