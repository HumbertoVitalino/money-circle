import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import { adminSql, appServerSql } from "../support/db";
import { todaySp } from "../support/cards";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";
import { casaPaidAs, createBenefitAs } from "../support/benefits";

// Intent 261206, U7 (NFR2.50, contract 14): the Ledger repository reads the "Pago com" masked for
// the reader. Ana, the author, reads her VR and its kind; Rafa, of the same Casa, reads only
// "other", never the id of Ana's benefit; an expense without a benefit reads null for both.
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let ana: SplitMember;
let rafa: SplitMember;
let vr: string;
let paid: string;
let plain: string;

afterAll(async () => {
  await closeDatabase();
});

beforeAll(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa"]);
  [ana, rafa] = casa.members as [SplitMember, SplitMember];
  const today = await todaySp(admin);
  vr = await createBenefitAs(appServer, ana.person.id, "vr");
  paid = await casaPaidAs(appServer, casa, ana, { benefitId: vr, occurredOn: today });
  plain = await casaPaidAs(appServer, casa, ana, { benefitId: null, occurredOn: today });
});

function readAs(member: SplitMember, transactionId: string) {
  return withPersonTransaction(member.person, (tx) =>
    createTransactionRepository(tx).findById(transactionId),
  );
}

describe("the Pago com read by the repository (NFR2.50)", () => {
  it("the author reads her benefit with its kind", async () => {
    expect((await readAs(ana, paid))?.paidWithBenefit).toEqual({ benefitId: vr, kind: "vr" });
  });

  it("another member reads only 'other', never the benefit's id", async () => {
    const record = await readAs(rafa, paid);
    expect(record?.paidWithBenefit).toBe("other");
    expect(JSON.stringify(record)).not.toContain(vr);
  });

  it("an expense without a benefit reads null for both", async () => {
    expect((await readAs(ana, plain))?.paidWithBenefit).toBeNull();
    expect((await readAs(rafa, plain))?.paidWithBenefit).toBeNull();
  });

  it("the month list of another member masks it the same way", async () => {
    const rows = await withPersonTransaction(rafa.person, (tx) =>
      createTransactionRepository(tx).listMyMonthExpenses("2000-01-01", "2100-01-01"),
    );
    const marks = rows
      .filter((r) => r.organizerId === casa.organizerId)
      .map((r) => r.paidWithBenefit);
    expect(marks.sort()).toEqual(["other", null].sort());
  });
});
