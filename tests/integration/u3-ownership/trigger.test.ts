import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError, type TxSql } from "../support/db";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";
import {
  answerAs,
  endFreezeAndRefuse,
  purchaseAs,
  recordAs,
  seriesAs,
  stateOf,
  updateAs,
} from "../support/ownership";

// Intent 261206, U3: the triggers <table>_ownership_guard on the three tables decide the
// confirmation of an ordinary write (BR2.1, BR3.1 to BR3.6), raise the revision only for the
// reopen columns of each table (NFR3.16, NFR3.23) and ignore a mark set by hand in an ordinary
// session (NFR2.16).
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let ana: SplitMember;
let beto: SplitMember;
let caio: SplitMember;
let month: string;

beforeAll(async () => {
  month = await currentMonth(admin);
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio", "Dani"]);
  [ana, beto, caio] = casa.members as [SplitMember, SplitMember, SplitMember];
});

/** As the migration owner, with the identity of `person` (current_user stays `postgres`). */
function asOwnerWithIdentity<T>(personId: string, fn: (tx: TxSql) => Promise<T>): Promise<T> {
  return admin.begin(async (tx) => {
    const claims = JSON.stringify({ sub: personId, role: "authenticated" });
    await tx`select set_config('request.jwt.claims', ${claims}, true)`;
    return fn(tx);
  }) as Promise<T>;
}

describe("the status of an ordinary write (BR2.1, BR3.1 to BR3.5)", () => {
  it("Só de another person waits for her, with revision 0", async () => {
    const id = await recordAs(appServer, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    expect(await stateOf(admin, "transaction", id)).toMatchObject({
      ownership: "member",
      owner: beto.membershipId,
      status: "pending",
      answeredAt: null,
      revision: 0,
      splitMode: "individual",
    });
  });

  it("naming herself, another member's expense is born confirmed (BR3.3 b)", async () => {
    const id = await recordAs(appServer, admin, casa, ana);
    await updateAs(appServer, beto, "transaction", id, {
      ownership: "member",
      owner_membership_id: beto.membershipId,
    });
    const state = await stateOf(admin, "transaction", id);
    expect(state).toMatchObject({ status: "confirmed", revision: 1 });
    expect(state.answeredAt).not.toBeNull();
  });

  it("refuses naming the author, someone outside the organizer or nobody (BR1.3)", async () => {
    await expectDbError(
      recordAs(appServer, admin, casa, ana, { ownership: "member", owner: ana.membershipId }),
      "22023",
    );
    await expectDbError(
      recordAs(appServer, admin, casa, ana, { ownership: "member", owner: randomUUID() }),
      "22023",
    );
    await expectDbError(recordAs(appServer, admin, casa, ana, { ownership: "member" }), "22023");
  });

  it("a confirmed expense changed by someone else waits again (BR3.1)", async () => {
    const id = await recordAs(appServer, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    expect(await answerAs(appServer, beto, "transaction", id, "confirmed", 0)).toBe(1);
    await updateAs(appServer, ana, "transaction", id, { amount_cents: 12_345 });
    expect(await stateOf(admin, "transaction", id)).toMatchObject({
      status: "pending",
      answeredAt: null,
      revision: 1,
    });
  });

  it("a confirmed expense changed by the named person stays confirmed (BR3.3 a)", async () => {
    const id = await recordAs(appServer, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    await answerAs(appServer, beto, "transaction", id, "confirmed", 0);
    const before = await stateOf(admin, "transaction", id);
    await updateAs(appServer, beto, "transaction", id, { amount_cents: 7_000 });
    const after = await stateOf(admin, "transaction", id);
    expect(after).toMatchObject({ status: "confirmed", revision: 1 });
    expect(after.answeredAt).toBe(before.answeredAt);
  });

  it("a pending expense changed by the named person stays pending (BR3.3)", async () => {
    const id = await recordAs(appServer, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    await updateAs(appServer, beto, "transaction", id, { occurred_on: `${month}-02` });
    expect(await stateOf(admin, "transaction", id)).toMatchObject({
      status: "pending",
      revision: 1,
    });
  });

  it("description and category never change the status nor the revision (BR3.2)", async () => {
    const id = await recordAs(appServer, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    await answerAs(appServer, beto, "transaction", id, "confirmed", 0);
    const before = await stateOf(admin, "transaction", id);
    await updateAs(appServer, ana, "transaction", id, {
      description: "Mercado",
      category_id: casa.categoryId,
    });
    expect(await stateOf(admin, "transaction", id)).toEqual(before);
  });

  it("changing the owner to another person waits for her", async () => {
    const id = await recordAs(appServer, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    await answerAs(appServer, beto, "transaction", id, "confirmed", 0);
    await updateAs(appServer, ana, "transaction", id, { owner_membership_id: caio.membershipId });
    expect(await stateOf(admin, "transaction", id)).toMatchObject({
      owner: caio.membershipId,
      status: "pending",
      answeredAt: null,
      revision: 1,
    });
  });

  it("leaving member: becoming author or split clears the owner and the status", async () => {
    const id = await recordAs(appServer, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    await updateAs(appServer, ana, "transaction", id, {
      ownership: "author",
      owner_membership_id: null,
    });
    expect(await stateOf(admin, "transaction", id)).toMatchObject({
      ownership: "author",
      owner: null,
      status: null,
      revision: 1,
      splitMode: "individual",
    });
  });
});

describe("a named membership that ended (BR3.5, BR1.3)", () => {
  it("a confirmed expense reopened after the exit becomes refused; naming her is refused", async () => {
    const local = await arrangeSplitCasa(appServer, admin, ["Lia", "Rui", "Teo"]);
    const [lia, rui, teo] = local.members as [SplitMember, SplitMember, SplitMember];
    const id = await recordAs(appServer, admin, local, lia, {
      ownership: "member",
      owner: rui.membershipId,
    });
    await answerAs(appServer, rui, "transaction", id, "confirmed", 0);
    expect(await endFreezeAndRefuse(appServer, rui, rui)).toBe(0);
    expect((await stateOf(admin, "transaction", id)).status).toBe("confirmed");

    await updateAs(appServer, teo, "transaction", id, { amount_cents: 999 });
    const state = await stateOf(admin, "transaction", id);
    expect(state).toMatchObject({ status: "refused", revision: 1 });
    expect(state.answeredAt).not.toBeNull();

    await expectDbError(
      recordAs(appServer, admin, local, lia, { ownership: "member", owner: rui.membershipId }),
      "22023",
    );
  });
});

describe("the revision moves only with the reopen columns (NFR3.23)", () => {
  it.each([
    ["amount_cents", 4_321, 1],
    ["occurred_on", "OTHER_DAY", 1],
    ["description", "Feira", 0],
  ] as const)("transaction.%s", async (column, value, bump) => {
    const id = await recordAs(appServer, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    const changed = value === "OTHER_DAY" ? `${month}-03` : value;
    await updateAs(appServer, ana, "transaction", id, { [column]: changed });
    expect((await stateOf(admin, "transaction", id)).revision).toBe(bump);
  });

  it.each([
    ["amount_cents", 5_555, 1],
    ["day_of_month", 20, 1],
    ["end_month", "NEXT", 1],
    ["description", "Aluguel", 0],
  ] as const)("recurring_series.%s", async (column, value, bump) => {
    const id = await seriesAs(appServer, casa, ana, {
      startMonth: month,
      ownership: "member",
      owner: beto.membershipId,
    });
    const changed = value === "NEXT" ? shiftMonth(month, 2) : value;
    await updateAs(appServer, ana, "recurring_series", id, { [column]: changed });
    expect((await stateOf(admin, "recurring_series", id)).revision).toBe(bump);
  });

  it("recurring_series.start_month", async () => {
    const id = await seriesAs(appServer, casa, ana, {
      startMonth: month,
      ownership: "member",
      owner: beto.membershipId,
    });
    await asOwnerWithIdentity(
      ana.person.id,
      (tx) =>
        tx`update app.recurring_series set start_month = ${shiftMonth(month, -1)},
                                           last_materialized_month = ${shiftMonth(month, -1)}
           where id = ${id}`,
    );
    expect(await stateOf(admin, "recurring_series", id)).toMatchObject({
      revision: 1,
      status: "pending",
    });
  });

  it.each([
    ["total_amount_cents", 33_333, 1],
    ["installment_count", 4, 1],
    ["purchased_on", "OTHER_DAY", 1],
    ["first_installment_month", "NEXT", 1],
    ["description", "Geladeira", 0],
  ] as const)("installment_purchase.%s", async (column, value, bump) => {
    const id = await purchaseAs(appServer, casa, ana, {
      purchasedOn: `${month}-05`,
      ownership: "member",
      owner: beto.membershipId,
    });
    const changed =
      value === "OTHER_DAY" ? `${month}-06` : value === "NEXT" ? shiftMonth(month, 1) : value;
    await updateAs(appServer, ana, "installment_purchase", id, { [column]: changed });
    expect((await stateOf(admin, "installment_purchase", id)).revision).toBe(bump);
  });
});

describe("the series and the purchase decide like the expense (BR3.6)", () => {
  it("a series and a purchase named for another person wait for her", async () => {
    const seriesId = await seriesAs(appServer, casa, ana, {
      startMonth: month,
      ownership: "member",
      owner: caio.membershipId,
    });
    const purchaseId = await purchaseAs(appServer, casa, beto, {
      purchasedOn: `${month}-05`,
      ownership: "member",
      owner: caio.membershipId,
    });
    expect((await stateOf(admin, "recurring_series", seriesId)).status).toBe("pending");
    expect((await stateOf(admin, "installment_purchase", purchaseId)).status).toBe("pending");
  });
});

describe("a forged mark (NFR2.16)", () => {
  it("set by hand as authenticated, the trigger still decides", async () => {
    const id = randomUUID();
    await asPerson(appServer, ana.person.id, async (tx) => {
      await tx`select set_config('app.ledger_confirmation_write', 'on', true)`;
      await tx`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id,
                                            occurred_on, author_membership_id, idempotency_key,
                                            ownership, owner_membership_id, confirmation_status,
                                            confirmation_answered_at, confirmation_revision)
               values (${id}, ${casa.organizerId}, 'expense', 100, ${casa.categoryId},
                       ${`${month}-10`}, ${ana.membershipId}, ${randomUUID()}, 'member',
                       ${beto.membershipId}, 'confirmed', now(), 7)`;
    });
    expect(await stateOf(admin, "transaction", id)).toMatchObject({
      status: "pending",
      answeredAt: null,
      revision: 0,
    });
  });
});
