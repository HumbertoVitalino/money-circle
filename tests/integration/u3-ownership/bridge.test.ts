import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  arrangePersonalSpace,
  asPerson,
  createAuthUser,
} from "../support/db";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";
import { currentMonth } from "../support/ledger";
import { purchaseAs, recordAs, seriesAs, stateOf, updateAs } from "../support/ownership";

// Intent 261206, U3 (BR8.4; NFR3.20): while split_mode exists, the triggers keep it in step with
// ownership, so the code of the previous delivery keeps working after a rollback of the code.
// A write of only split_mode (previous code) defines ownership; a write of ownership (U3) defines
// split_mode; with both, ownership wins. In Pessoal both stay empty.
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let ana: SplitMember;
let beto: SplitMember;
let month: string;

beforeAll(async () => {
  month = await currentMonth(admin);
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
  [ana, beto] = casa.members as [SplitMember, SplitMember];
});

describe("an INSERT", () => {
  it.each([
    ["split", "split"],
    ["individual", "author"],
  ] as const)("of only split_mode %s gives ownership %s", async (splitMode, ownership) => {
    const id = await recordAs(appServer, admin, casa, ana, { ownership: null, splitMode });
    expect(await stateOf(admin, "transaction", id)).toMatchObject({
      ownership,
      splitMode,
      status: null,
    });
  });

  it.each([
    ["split", "split"],
    ["author", "individual"],
    ["member", "individual"],
  ] as const)("of only ownership %s gives split_mode %s", async (ownership, splitMode) => {
    const id = await recordAs(appServer, admin, casa, ana, {
      ownership,
      owner: ownership === "member" ? beto.membershipId : null,
    });
    expect(await stateOf(admin, "transaction", id)).toMatchObject({ ownership, splitMode });
  });

  it("of both: ownership wins", async () => {
    const id = await recordAs(appServer, admin, casa, ana, {
      ownership: "split",
      splitMode: "individual",
    });
    expect(await stateOf(admin, "transaction", id)).toMatchObject({
      ownership: "split",
      splitMode: "split",
    });
  });

  it("of a series and of a purchase follows the same bridge", async () => {
    const seriesId = await seriesAs(appServer, casa, ana, {
      startMonth: month,
      ownership: "author",
    });
    const purchaseId = await purchaseAs(appServer, casa, ana, {
      purchasedOn: `${month}-05`,
      ownership: "member",
      owner: beto.membershipId,
    });
    expect((await stateOf(admin, "recurring_series", seriesId)).splitMode).toBe("individual");
    expect((await stateOf(admin, "installment_purchase", purchaseId)).splitMode).toBe("individual");
  });

  it("in Pessoal keeps both empty", async () => {
    const person = await createAuthUser("bridge");
    const space = await arrangePersonalSpace(appServer, person);
    expect(await stateOf(admin, "transaction", space.transactionId)).toMatchObject({
      ownership: null,
      splitMode: null,
      status: null,
    });
    const id = randomUUID();
    await asPerson(
      appServer,
      person.id,
      (tx) => tx`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id,
                                               occurred_on, author_membership_id, idempotency_key)
                 values (${id}, ${space.organizerId}, 'expense', 100, ${space.expenseCategoryId},
                         current_date, ${space.membershipId}, ${randomUUID()})`,
    );
    expect((await stateOf(admin, "transaction", id)).ownership).toBeNull();
  });
});

describe("an UPDATE", () => {
  it("of only split_mode (previous code) defines ownership and clears the named person", async () => {
    const id = await recordAs(appServer, admin, casa, ana, {
      ownership: "member",
      owner: beto.membershipId,
    });
    await updateAs(appServer, ana, "transaction", id, { split_mode: "split" });
    expect(await stateOf(admin, "transaction", id)).toMatchObject({
      ownership: "split",
      owner: null,
      status: null,
      splitMode: "split",
    });
    await updateAs(appServer, ana, "transaction", id, { split_mode: "individual" });
    expect(await stateOf(admin, "transaction", id)).toMatchObject({
      ownership: "author",
      splitMode: "individual",
    });
  });

  it("of ownership (U3) recomputes split_mode, even when split_mode is also sent", async () => {
    const id = await recordAs(appServer, admin, casa, ana);
    await updateAs(appServer, ana, "transaction", id, { ownership: "author" });
    expect((await stateOf(admin, "transaction", id)).splitMode).toBe("individual");
    await updateAs(appServer, ana, "transaction", id, {
      ownership: "split",
      split_mode: "individual",
    });
    expect(await stateOf(admin, "transaction", id)).toMatchObject({
      ownership: "split",
      splitMode: "split",
    });
  });

  it("of only split_mode on a series and a purchase defines ownership", async () => {
    const seriesId = await seriesAs(appServer, casa, ana, { startMonth: month });
    const purchaseId = await purchaseAs(appServer, casa, ana, { purchasedOn: `${month}-05` });
    await updateAs(appServer, ana, "recurring_series", seriesId, { split_mode: "individual" });
    await updateAs(appServer, ana, "installment_purchase", purchaseId, {
      split_mode: "individual",
    });
    expect((await stateOf(admin, "recurring_series", seriesId)).ownership).toBe("author");
    expect((await stateOf(admin, "installment_purchase", purchaseId)).ownership).toBe("author");
  });
});
