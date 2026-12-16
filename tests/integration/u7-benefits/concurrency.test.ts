import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, type TxSql } from "../support/db";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";
import { shiftMonth } from "../support/ledger";
import { todaySp } from "../support/cards";
import {
  archiveAs,
  createBenefitAs,
  isArchived,
  markOf,
  paidSeriesAs,
  rechargeAs,
} from "../support/benefits";

// Intent 261206, U7 (NFR3.51, NFR3.52): calls at the same time. One call runs in a transaction
// held open after its work, the other is started and waits on the lock the first one took; a
// watcher connection sees it waiting, then the first commits. Both connections are this file's own
// and are closed at the end.
const admin = adminSql();
const appServer = appServerSql();
const watcher = adminSql();

afterAll(async () => {
  await Promise.all([watcher.end(), admin.end(), appServer.end()]);
});

let casa: SplitCasa;
let ana: SplitMember;
let rafa: SplitMember;
let today: string;
let month: string;

beforeEach(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa"]);
  [ana, rafa] = casa.members as [SplitMember, SplitMember];
  today = await todaySp(admin);
  month = today.slice(0, 7);
});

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

/**
 * Runs `first` as `firstPerson` and keeps its transaction open; starts `second`, waits until it
 * waits on a lock, then commits the first. Answers how the second ended.
 */
async function firstHolds<T>(
  firstPerson: string,
  first: (tx: TxSql) => Promise<unknown>,
  second: () => Promise<T>,
): Promise<PromiseSettledResult<T>> {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let done!: () => void;
  const isDone = new Promise<void>((resolve) => (done = resolve));
  const holder = asPerson(appServer, firstPerson, async (tx) => {
    await first(tx);
    done();
    await released;
  });
  await isDone;
  const settled = Promise.allSettled([second()]);
  await waitingOnLocks(1);
  release();
  await holder;
  return (await settled)[0]!;
}

async function occurrenceMarks(seriesId: string): Promise<(string | null)[]> {
  const rows = await admin<{ mark: string | null }[]>`
    select paid_with_benefit_id as mark from app.transaction
    where recurring_series_id = ${seriesId} order by occurrence_month`;
  return rows.map((r) => r.mark);
}

describe("archiving and opening the next month at the same time (NFR3.52)", () => {
  it("archiving first: the generation waits and writes the month without the mark", async () => {
    const vr = await createBenefitAs(appServer, ana.person.id, "vr");
    const seriesId = await paidSeriesAs(appServer, casa, ana, {
      startMonth: shiftMonth(month, -1),
      benefitId: vr,
    });
    const generation = await firstHolds(
      ana.person.id,
      (tx) => tx`select app.archive_benefit(${vr}::uuid)`,
      () =>
        asPerson(
          appServer,
          rafa.person.id,
          (tx) => tx`select app.ensure_series_month(${casa.organizerId}::uuid, ${month})`,
        ),
    );
    expect(generation.status).toBe("fulfilled");
    expect(await isArchived(admin, vr)).toBe(true);
    expect(await markOf(admin, "recurring_series", seriesId)).toBeNull();
    expect(await occurrenceMarks(seriesId)).toEqual([null]);
  });

  it("generating first: the occurrence keeps the mark of a benefit still active, then it is archived", async () => {
    const vr = await createBenefitAs(appServer, ana.person.id, "vr");
    const seriesId = await paidSeriesAs(appServer, casa, ana, {
      startMonth: shiftMonth(month, -1),
      benefitId: vr,
    });
    const archive = await firstHolds(
      rafa.person.id,
      (tx) => tx`select app.ensure_series_month(${casa.organizerId}::uuid, ${month})`,
      () => archiveAs(appServer, ana.person.id, vr),
    );
    expect(archive.status).toBe("fulfilled");
    expect(await occurrenceMarks(seriesId)).toEqual([vr]);
    expect(await markOf(admin, "recurring_series", seriesId)).toBeNull();
    expect(await isArchived(admin, vr)).toBe(true);
  });
});

describe("archiving and marking a series at the same time (code review U7, Major 1)", () => {
  it("archiving first: marking the series waits, sees the archive and is refused", async () => {
    const vr = await createBenefitAs(appServer, ana.person.id, "vr");
    const seriesId = await paidSeriesAs(appServer, casa, ana, {
      startMonth: shiftMonth(month, -1),
      benefitId: null,
    });
    const marking = await firstHolds(
      ana.person.id,
      (tx) => tx`select app.archive_benefit(${vr}::uuid)`,
      () =>
        asPerson(
          appServer,
          ana.person.id,
          (tx) => tx`update app.recurring_series set paid_with_benefit_id = ${vr}
                     where id = ${seriesId}`,
        ),
    );
    expect(marking.status).toBe("rejected");
    expect((marking as PromiseRejectedResult).reason).toMatchObject({ code: "23514" });
    expect(await isArchived(admin, vr)).toBe(true);
    expect(await markOf(admin, "recurring_series", seriesId)).toBeNull();
    const generation = await asPerson(
      appServer,
      rafa.person.id,
      (tx) => tx`select app.ensure_series_month(${casa.organizerId}::uuid, ${month})`,
    ).then(
      () => "fulfilled",
      () => "rejected",
    );
    expect(generation).toBe("fulfilled");
    expect(await occurrenceMarks(seriesId)).toEqual([null]);
  });

  it("marking first: archiving waits, then removes the mark it now sees", async () => {
    const vr = await createBenefitAs(appServer, ana.person.id, "vr");
    const seriesId = await paidSeriesAs(appServer, casa, ana, {
      startMonth: shiftMonth(month, -1),
      benefitId: null,
    });
    const archive = await firstHolds(
      ana.person.id,
      (tx) => tx`update app.recurring_series set paid_with_benefit_id = ${vr}
                 where id = ${seriesId}`,
      () => archiveAs(appServer, ana.person.id, vr),
    );
    expect(archive.status).toBe("fulfilled");
    expect(await isArchived(admin, vr)).toBe(true);
    expect(await markOf(admin, "recurring_series", seriesId)).toBeNull();
  });
});

describe("the same recharge key at the same time (NFR3.51)", () => {
  async function rechargesOf(benefitId: string) {
    const rows = await admin<{ amount: string }[]>`
      select amount_cents::text as amount from app.benefit_recharge where benefit_id = ${benefitId}`;
    return rows.map((r) => Number(r.amount));
  }

  it("with the same content: one recharge; the second meets the key (23505), for the reread", async () => {
    const vr = await createBenefitAs(appServer, ana.person.id, "vr");
    const call = { amountCents: 80_000, rechargedOn: today, key: `same-${Date.now()}` };
    const second = await firstHolds(
      ana.person.id,
      (tx) => tx`insert into app.benefit_recharge (benefit_id, amount_cents, recharged_on,
                                                    idempotency_key)
                 values (${vr}, ${call.amountCents}, ${call.rechargedOn}, ${call.key})`,
      () => rechargeAs(appServer, ana.person.id, vr, call),
    );
    expect(second.status).toBe("rejected");
    expect((second as PromiseRejectedResult).reason).toMatchObject({ code: "23505" });
    expect(await rechargesOf(vr)).toEqual([80_000]);
  });

  it("with another value: still one recharge, the first one (the repository answers mismatch)", async () => {
    const vr = await createBenefitAs(appServer, ana.person.id, "vr");
    const key = `other-${Date.now()}`;
    const second = await firstHolds(
      ana.person.id,
      (tx) => tx`insert into app.benefit_recharge (benefit_id, amount_cents, recharged_on,
                                                    idempotency_key)
                 values (${vr}, 50000, ${today}, ${key})`,
      () =>
        rechargeAs(appServer, ana.person.id, vr, { amountCents: 60_000, rechargedOn: today, key }),
    );
    expect(second.status).toBe("rejected");
    expect(await rechargesOf(vr)).toEqual([50_000]);
  });
});
