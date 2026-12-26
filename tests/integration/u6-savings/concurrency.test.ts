import { beforeAll, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, type Sql, type TxSql } from "../support/db";
import { setWealthAs } from "../support/balance";
import { todaySp } from "../support/cards";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";
import { boxValueOf, createBoxAs, movementsOf, moveAs } from "../support/savings";

// Intent 261206, U6 (NFR3.45, NFR3.46, NFR2.39): calls at the same time. To make them really
// meet, a third connection holds the lock the functions take (the box row, or the advisory lock
// of the limit trigger) until both calls are waiting on it, then lets them go.
const admin = adminSql();
const appServer = appServerSql();
const watcher = adminSql();

let ana: NamedPerson;
let today: string;

async function waitingOnLocks(count: number): Promise<void> {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const [row] = await watcher<{ n: number }[]>`
      select count(*)::int as n from pg_stat_activity
      where wait_event_type = 'Lock' and state = 'active' and pid <> pg_backend_pid()`;
    if (row!.n >= count) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`expected ${count} calls waiting on a lock`);
}

/** Holds `lock` in a transaction of the owner until `calls` are both waiting, then releases it. */
async function meeting<T>(
  lock: (tx: TxSql) => Promise<unknown>,
  calls: () => Promise<T>[],
): Promise<PromiseSettledResult<T>[]> {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let locked!: () => void;
  const isLocked = new Promise<void>((resolve) => (locked = resolve));
  const holder = admin.begin(async (tx) => {
    await lock(tx);
    locked();
    await released;
  });
  await isLocked;
  const settled = Promise.allSettled(calls());
  await waitingOnLocks(2);
  release();
  await holder;
  return settled;
}

function codesOf(results: PromiseSettledResult<unknown>[]) {
  return results
    .filter((r): r is PromiseRejectedResult => r.status === "rejected")
    .map((r) => (r.reason as { code?: string; message?: string }).message);
}

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "c", "Ana");
  await setWealthAs(appServer, ana.id, 1_000_000);
  today = await todaySp(admin);
});

function holdBox(boxId: string) {
  return (tx: TxSql) => tx`select 1 from app.savings_box where id = ${boxId} for update`;
}

describe("two redemptions at the same time (NFR3.45)", () => {
  it("never pass the value of the box: one wins, the other is redeem.aboveValue", async () => {
    const box = await createBoxAs(appServer, ana.id, "Duas abas", 1_000);
    const results = await meeting(holdBox(box), () => [
      moveAs(appServer, ana.id, "redeem", box, { amountCents: 700, occurredOn: today }),
      moveAs(appServer, ana.id, "redeem", box, { amountCents: 700, occurredOn: today }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(codesOf(results)).toEqual(["redeem.aboveValue"]);
    expect(await boxValueOf(admin, box)).toBe(300);
  });
});

describe("the same key at the same time (NFR3.46, BR1.11)", () => {
  it("with the same content writes one movement and both get its id", async () => {
    const box = await createBoxAs(appServer, ana.id, "Mesma chave", 0);
    const call = { amountCents: 250, occurredOn: today, key: `same-${Date.now()}` };
    const results = await meeting(holdBox(box), () => [
      moveAs(appServer, ana.id, "invest", box, call),
      moveAs(appServer, ana.id, "invest", box, call),
    ]);
    const ids = results.map((r) => (r.status === "fulfilled" ? r.value : null));
    expect(ids[0]).not.toBeNull();
    expect(ids[1]).toBe(ids[0]);
    expect(await movementsOf(admin, box)).toHaveLength(1);
    expect(await boxValueOf(admin, box)).toBe(250);
  });

  it("with another value, the second is idempotency.mismatch", async () => {
    const box = await createBoxAs(appServer, ana.id, "Outro valor", 0);
    const key = `other-${Date.now()}`;
    const results = await meeting(holdBox(box), () => [
      moveAs(appServer, ana.id, "invest", box, { amountCents: 100, occurredOn: today, key }),
      moveAs(appServer, ana.id, "invest", box, { amountCents: 200, occurredOn: today, key }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(codesOf(results)).toEqual(["idempotency.mismatch"]);
    expect(await movementsOf(admin, box)).toHaveLength(1);
  });

  it("for another box, the unique_violation of the key is read again: idempotency.mismatch", async () => {
    const first = await createBoxAs(appServer, ana.id, "Primeira", 0);
    const second = await createBoxAs(appServer, ana.id, "Segunda", 0);
    const key = `race-${Date.now()}`;
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    let inserted!: () => void;
    const isInserted = new Promise<void>((resolve) => (inserted = resolve));
    // Ana's first call is still open (inserted, not committed) when the second one inserts.
    const open = asPerson(appServer, ana.id, async (tx) => {
      await tx`select app.savings_invest(${first}::uuid, 100::bigint, ${today}::date, ${key})`;
      inserted();
      await released;
    });
    await isInserted;
    const racing = moveAs(appServer, ana.id, "invest", second, {
      amountCents: 100,
      occurredOn: today,
      key,
    }).then(
      () => null,
      (error: { message?: string; code?: string }) => error,
    );
    await waitingOnLocks(1);
    release();
    await open;
    expect(await racing).toMatchObject({ code: "22023", message: "idempotency.mismatch" });
    expect(await boxValueOf(admin, second)).toBe(0);
  });
});

describe("two boxes created at the limit (NFR2.39)", () => {
  async function fill(sql: Sql, personId: string, count: number) {
    await sql`insert into app.savings_box (person_id, name)
              select ${personId}::uuid, 'Caixinha ' || n from generate_series(1, ${count}) n`;
  }

  it("the 101st box is refused (23514), archived boxes counted, also with two at the same time", async () => {
    const bia = await arrangeNamedPerson(appServer, admin, "c", "Bia");
    // 99 boxes, one of them archived: only one more fits.
    await fill(admin, bia.id, 99);
    await admin`update app.savings_box set archived_at = now()
                where person_id = ${bia.id} and name = 'Caixinha 1'`;
    const results = await meeting(
      (tx) => tx`select pg_advisory_xact_lock(hashtextextended(${`savings_box:${bia.id}`}, 0))`,
      () => [createBoxAs(appServer, bia.id, "Nova A"), createBoxAs(appServer, bia.id, "Nova B")],
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(
      results
        .filter((r): r is PromiseRejectedResult => r.status === "rejected")
        .map((r) => (r.reason as { code?: string }).code),
    ).toEqual(["23514"]);
    const [row] = await admin<{ n: number }[]>`
      select count(*)::int as n from app.savings_box where person_id = ${bia.id}`;
    expect(row!.n).toBe(100);
    const error = await createBoxAs(appServer, bia.id, "Mais uma").catch(
      (e: { code?: string }) => e,
    );
    expect(error).toMatchObject({ code: "23514" });
  });
});
