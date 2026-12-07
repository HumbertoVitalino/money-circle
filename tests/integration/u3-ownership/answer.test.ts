import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asAnonymousAuthenticated,
  asPerson,
  createAuthUser,
  expectDbError,
} from "../support/db";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";
import {
  answerAs,
  childrenOf,
  endFreezeAndRefuse,
  ensureMonthAs,
  firstOccurrenceAs,
  insertExpense,
  purchaseAs,
  recordAs,
  seriesAs,
  stateOf,
  updateAs,
} from "../support/ownership";

// Intent 261206, U3: app.answer_expense_confirmation (BR2.3, BR2.4, BR5.2; NFR2.14, NFR3.14,
// NFR3.16, NFR3.22). Only the active person of the named membership answers, only an expense that
// waits, and only at the revision she saw; the answer applies to the whole group that waits for
// her, all or nothing; the mark is off again before the function returns.
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let ana: SplitMember;
let beto: SplitMember;
let caio: SplitMember;
let month: string;

beforeAll(async () => {
  month = await currentMonth(admin);
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
  [ana, beto, caio] = casa.members as [SplitMember, SplitMember, SplitMember];
});

function pendingForBeto(): Promise<string> {
  return recordAs(appServer, admin, casa, ana, { ownership: "member", owner: beto.membershipId });
}

/** The error a promise rejects with. */
async function errorOf(promise: Promise<unknown>): Promise<{ code?: string; hint?: string }> {
  try {
    await promise;
  } catch (error) {
    return error as { code?: string; hint?: string };
  }
  throw new Error("expected an error");
}

describe("who answers (BR2.3, NFR2.14)", () => {
  it("the named person confirms; only the status and the moment change (BR2.4)", async () => {
    const id = await pendingForBeto();
    const before = await stateOf(admin, "transaction", id);
    expect(await answerAs(appServer, beto, "transaction", id, "confirmed", 0)).toBe(1);
    const after = await stateOf(admin, "transaction", id);
    expect(after).toMatchObject({ ...before, status: "confirmed", answeredAt: after.answeredAt });
    expect(after.answeredAt).not.toBeNull();
  });

  it("the named person refuses", async () => {
    const id = await pendingForBeto();
    expect(await answerAs(appServer, beto, "transaction", id, "refused", 0)).toBe(1);
    expect((await stateOf(admin, "transaction", id)).status).toBe("refused");
  });

  it.each(["author", "another member"])("%s gets 42501", async (who) => {
    const id = await pendingForBeto();
    const caller = who === "author" ? ana : caio;
    await expectDbError(answerAs(appServer, caller, "transaction", id, "confirmed", 0), "42501");
    expect((await stateOf(admin, "transaction", id)).status).toBe("pending");
  });

  it("a non-member and a call without a session get 42501", async () => {
    const id = await pendingForBeto();
    const stranger = await createAuthUser("stranger");
    await expectDbError(
      asPerson(
        appServer,
        stranger.id,
        (tx) =>
          tx`select app.answer_expense_confirmation('transaction', ${id}::uuid, 'confirmed', 0)`,
      ),
      "42501",
    );
    await expectDbError(
      asAnonymousAuthenticated(
        appServer,
        (tx) =>
          tx`select app.answer_expense_confirmation('transaction', ${id}::uuid, 'confirmed', 0)`,
      ),
      "42501",
    );
  });

  it("an ex-member gets 42501 (her pending expenses were refused at the exit)", async () => {
    const local = await arrangeSplitCasa(appServer, admin, ["Lia", "Rui"]);
    const [lia, rui] = local.members as [SplitMember, SplitMember];
    const id = await recordAs(appServer, admin, local, lia, {
      ownership: "member",
      owner: rui.membershipId,
    });
    expect(await endFreezeAndRefuse(appServer, rui, rui)).toBe(1);
    await expectDbError(answerAs(appServer, rui, "transaction", id, "confirmed", 0), "42501");
  });

  it.each([
    ["transaction", "maybe"],
    ["expense", "confirmed"],
  ])("kind %s with answer %s gets 22023", async (kind, answer) => {
    const id = await pendingForBeto();
    await expectDbError(
      asPerson(
        appServer,
        beto.person.id,
        (tx) => tx`select app.answer_expense_confirmation(${kind}, ${id}::uuid, ${answer}, 0)`,
      ),
      "22023",
    );
  });

  it("an expense that no longer waits gets 40001 (answered)", async () => {
    const id = await pendingForBeto();
    await answerAs(appServer, beto, "transaction", id, "confirmed", 0);
    const error = await errorOf(answerAs(appServer, beto, "transaction", id, "refused", 0));
    expect(error).toMatchObject({ code: "40001", hint: "answered" });
  });

  it("an old revision gets 40001 (stale) and changes nothing (NFR3.16 a)", async () => {
    const id = await pendingForBeto();
    await updateAs(appServer, ana, "transaction", id, { amount_cents: 11_111 });
    const error = await errorOf(answerAs(appServer, beto, "transaction", id, "confirmed", 0));
    expect(error).toMatchObject({ code: "40001", hint: "stale" });
    expect(await stateOf(admin, "transaction", id)).toMatchObject({
      status: "pending",
      revision: 1,
    });
    expect(await answerAs(appServer, beto, "transaction", id, "confirmed", 1)).toBe(1);
  });
});

describe("the group (BR5.2, NFR3.14)", () => {
  it("an occurrence's answer applies to the series and to the occurrences that wait for her", async () => {
    const start = shiftMonth(month, -2);
    const seriesId = await seriesAs(appServer, casa, ana, {
      startMonth: start,
      ownership: "member",
      owner: beto.membershipId,
    });
    const first = await firstOccurrenceAs(appServer, casa, ana, seriesId, {
      month: start,
      ownership: "member",
      owner: beto.membershipId,
    });
    expect(await ensureMonthAs(appServer, ana, casa.organizerId, month)).toBe(2);
    let rows = await childrenOf(admin, { seriesId });
    expect(rows.map((r) => r.status)).toEqual(["pending", "pending", "pending"]);
    // "Só este mês": the middle occurrence now waits for Caio and stays out of Beto's group.
    await updateAs(appServer, ana, "transaction", rows[1]!.id, {
      owner_membership_id: caio.membershipId,
    });

    const answered = await answerAs(appServer, beto, "transaction", first, "confirmed", 0);
    expect(answered).toBe(3);
    expect((await stateOf(admin, "recurring_series", seriesId)).status).toBe("confirmed");
    rows = await childrenOf(admin, { seriesId });
    expect(rows.map((r) => [r.owner, r.status])).toEqual([
      [beto.membershipId, "confirmed"],
      [caio.membershipId, "pending"],
      [beto.membershipId, "confirmed"],
    ]);
  });

  it("an installment's answer applies to the purchase and to every installment", async () => {
    const purchaseId = await purchaseAs(appServer, casa, ana, {
      purchasedOn: `${month}-05`,
      ownership: "member",
      owner: beto.membershipId,
    });
    const rows = await childrenOf(admin, { purchaseId });
    expect(rows).toHaveLength(3);
    expect(await answerAs(appServer, beto, "transaction", rows[1]!.id, "refused", 0)).toBe(4);
    expect((await stateOf(admin, "installment_purchase", purchaseId)).status).toBe("refused");
    expect((await childrenOf(admin, { purchaseId })).every((r) => r.status === "refused")).toBe(
      true,
    );
  });

  it("answering the series itself works too", async () => {
    const seriesId = await seriesAs(appServer, casa, ana, {
      startMonth: month,
      ownership: "member",
      owner: beto.membershipId,
    });
    expect(await answerAs(appServer, beto, "series", seriesId, "confirmed", 0)).toBe(1);
  });

  it("a forced failure in the group changes nothing and leaves the mark off", async () => {
    const purchaseId = await purchaseAs(appServer, casa, ana, {
      purchasedOn: `${month}-05`,
      ownership: "member",
      owner: beto.membershipId,
    });
    const [last] = (await childrenOf(admin, { purchaseId })).slice(-1);
    const claims = JSON.stringify({ sub: beto.person.id, role: "authenticated" });
    const seen = await admin
      .begin(async (tx) => {
        // A check that only the last installment breaks, valid in this transaction only.
        await tx.unsafe(
          `alter table app.transaction add constraint u3_forced_failure
           check (id <> '${last!.id}' or confirmation_status is distinct from 'confirmed') not valid`,
        );
        await tx`select set_config('role', 'authenticated', true),
                      set_config('request.jwt.claims', ${claims}, true)`;
        let code: string | undefined;
        try {
          await tx.savepoint(
            (sp) =>
              sp`select app.answer_expense_confirmation('purchase', ${purchaseId}::uuid, 'confirmed', 0)`,
          );
        } catch (error) {
          code = (error as { code?: string }).code;
        }
        const statuses = await tx<{ status: string }[]>`
        select confirmation_status as status from app.transaction
        where installment_purchase_id = ${purchaseId}
        union all
        select confirmation_status from app.installment_purchase where id = ${purchaseId}`;
        const [mark] = await tx<{ mark: string | null }[]>`
        select current_setting('app.ledger_confirmation_write', true) as mark`;
        throw Object.assign(new Error("rollback"), {
          result: { code, statuses: statuses.map((s) => s.status), mark: mark?.mark ?? "" },
        });
      })
      .catch((error: { result?: unknown }) => error.result);
    expect(seen).toEqual({
      code: "23514",
      statuses: ["pending", "pending", "pending", "pending"],
      mark: "",
    });
  });

  it("after an answer, an ordinary write in the same transaction goes through the trigger (NFR3.22)", async () => {
    const id = await pendingForBeto();
    const today = `${month}-10`;
    const [result] = await asPerson(appServer, beto.person.id, async (tx) => {
      await tx`select app.answer_expense_confirmation('transaction', ${id}::uuid, 'confirmed', 0)`;
      const forged = await insertExpense(
        tx,
        casa,
        beto,
        { ownership: "member", owner: caio.membershipId },
        today,
      );
      await tx`update app.transaction set amount_cents = 5 where id = ${forged}`;
      return tx<{ mark: string; status: string }[]>`
        select current_setting('app.ledger_confirmation_write', true) as mark,
               confirmation_status as status
        from app.transaction where id = ${forged}`;
    });
    expect(result).toEqual({ mark: "", status: "pending" });
  });
});
