import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError } from "../support/db";
import {
  arrangeSplitCasa,
  endAndFreeze,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";
import {
  answerAs,
  childrenOf,
  countByStatus,
  endFreezeAndRefuse,
  ensureMonthAs,
  firstOccurrenceAs,
  purchaseAs,
  recordAs,
  seriesAs,
  stateOf,
} from "../support/ownership";

// Intent 261206, U3: app.refuse_pending_on_exit (BR6.1, BR6.2, Q2; NFR2.17, NFR3.18, NFR3.19).
// In the transaction of the exit, every pending expense, series and purchase named for the
// membership and its "member confirmed" series become refused; what she already confirmed stays.
// The guard is the one of app.freeze_split_on_exit.
const admin = adminSql();
const appServer = appServerSql();

let month: string;
let casa: SplitCasa;
let ana: SplitMember;
let beto: SplitMember;
let caio: SplitMember;

beforeEach(async () => {
  month = await currentMonth(admin);
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
  [ana, beto, caio] = casa.members as [SplitMember, SplitMember, SplitMember];
});

describe("the exit of the named person (BR6.1, BR6.2, Q2)", () => {
  it("refuses what waits and the confirmed series; the confirmed rows stay", async () => {
    const pending = await recordAs(appServer, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    const confirmed = await recordAs(appServer, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    await answerAs(appServer, beto, "transaction", confirmed, "confirmed", 0);
    const start = shiftMonth(month, -1);
    const seriesId = await seriesAs(appServer, casa, ana, {
      startMonth: start,
      ownership: "member",
      owner: beto.membershipId,
    });
    const occurrence = await firstOccurrenceAs(appServer, casa, ana, seriesId, {
      month: start,
      ownership: "member",
      owner: beto.membershipId,
    });
    // The answer to the series also confirms its waiting occurrence (BR5.2).
    expect(await answerAs(appServer, beto, "series", seriesId, "confirmed", 0)).toBe(2);
    const purchaseId = await purchaseAs(appServer, casa, caio, {
      purchasedOn: `${month}-05`,
      ownership: "member",
      owner: beto.membershipId,
    });

    // 1 expense + 1 series + 1 purchase + 3 installments.
    expect(await endFreezeAndRefuse(appServer, beto, beto)).toBe(6);
    expect((await stateOf(admin, "transaction", pending)).status).toBe("refused");
    expect((await stateOf(admin, "transaction", pending)).answeredAt).not.toBeNull();
    expect((await stateOf(admin, "transaction", confirmed)).status).toBe("confirmed");
    expect((await stateOf(admin, "transaction", occurrence)).status).toBe("confirmed");
    expect((await stateOf(admin, "recurring_series", seriesId)).status).toBe("refused");
    expect((await stateOf(admin, "installment_purchase", purchaseId)).status).toBe("refused");
    expect(await countByStatus(admin, beto.membershipId, "pending")).toBe(0);

    // NFR3.19: the next occurrences are born refused, copied from the series.
    expect(await ensureMonthAs(appServer, ana, casa.organizerId, month)).toBe(1);
    const rows = await childrenOf(admin, { seriesId });
    expect(rows.map((r) => r.status)).toEqual(["confirmed", "refused"]);
  });

  it("a repetition in a later transaction returns 0", async () => {
    await recordAs(appServer, admin, casa, ana, { ownership: "member", owner: beto.membershipId });
    expect(await endFreezeAndRefuse(appServer, beto, beto)).toBe(1);
    const again = await asPerson(appServer, ana.person.id, async (tx) => {
      const [row] = await tx<{ n: number }[]>`
        select app.refuse_pending_on_exit(${beto.membershipId}::uuid) as n`;
      return row!.n;
    });
    expect(again).toBe(0);
  });
});

describe("the guard (NFR2.17)", () => {
  it("an active membership gets 42501", async () => {
    await expectDbError(
      asPerson(
        appServer,
        ana.person.id,
        (tx) => tx`select app.refuse_pending_on_exit(${beto.membershipId}::uuid)`,
      ),
      "42501",
    );
  });

  it("a membership ended before, with something still pending, gets 42501", async () => {
    await recordAs(appServer, admin, casa, ana, { ownership: "member", owner: beto.membershipId });
    // The exit without the Ledger's reaction (as before U3).
    await endAndFreeze(appServer, beto, beto);
    await expectDbError(
      asPerson(
        appServer,
        ana.person.id,
        (tx) => tx`select app.refuse_pending_on_exit(${beto.membershipId}::uuid)`,
      ),
      "42501",
    );
  });

  it("a failure in the refusal undoes the whole exit (NFR3.18)", async () => {
    const id = await recordAs(appServer, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    const claims = JSON.stringify({ sub: beto.person.id, role: "authenticated" });
    await expectDbError(
      admin.begin(async (tx) => {
        await tx.unsafe(
          `alter table app.transaction add constraint u3_forced_exit_failure
             check (id <> '${id}' or confirmation_status is distinct from 'refused') not valid`,
        );
        await tx`select set_config('role', 'authenticated', true),
                        set_config('request.jwt.claims', ${claims}, true)`;
        await tx`select app.end_membership(${beto.membershipId}::uuid, 'left')`;
        await tx`select app.refuse_pending_on_exit(${beto.membershipId}::uuid)`;
      }),
      "23514",
    );
    const [membership] = await admin<{ status: string }[]>`
      select status from app.membership where id = ${beto.membershipId}`;
    expect(membership?.status).toBe("active");
    expect((await stateOf(admin, "transaction", id)).status).toBe("pending");
  });
});
