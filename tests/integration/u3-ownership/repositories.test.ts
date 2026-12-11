import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { LedgerRefusedError } from "@/ledger/application/ledger-refused";
import { createInstallmentPurchaseRepository } from "@/ledger/infrastructure/installment-purchase-repository";
import { ledgerErrorOf } from "@/ledger/infrastructure/ledger-errors";
import { createRecurringSeriesRepository } from "@/ledger/infrastructure/recurring-series-repository";
import {
  createTransactionRepository,
  type NewTransaction,
} from "@/ledger/infrastructure/transaction-repository";
import { closeDatabase } from "@/platform/db/client";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql, type TestPerson } from "../support/db";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";
import { purchaseAs, seriesAs, stateOf } from "../support/ownership";

// Intent 261206, U3: the Ledger repositories against the local Supabase, through
// withPersonTransaction exactly as the use cases run them. Each new operation; the lists with
// expenses in two organizers and of another person (NFR2.19); the share inputs without
// description nor author; the totals without pending and refused (BR7.2); the translation of each
// SQLSTATE (NFR7.14); a read right after an answer already shows it (NFR1.23).
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let other: SplitCasa;
let ana: SplitMember;
let beto: SplitMember;
let caio: SplitMember;
let betoElsewhere: SplitMember;
let month: string;

const as = <T>(person: TestPerson, work: (tx: PersonTx) => Promise<T>) =>
  withPersonTransaction(person, work);
const repo = createTransactionRepository;

beforeAll(async () => {
  month = await currentMonth(admin);
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
  [ana, beto, caio] = casa.members as [SplitMember, SplitMember, SplitMember];
  // Beto also in a second organizer, owned by Rui, with his own pending expense there.
  other = await arrangeSplitCasa(appServer, admin, ["Rui"]);
  const [rui] = other.members as [SplitMember];
  const membershipId = randomUUID();
  await admin`insert into app.membership (id, organizer_id, person_id, role, status)
              values (${membershipId}, ${other.organizerId}, ${beto.person.id}, 'member', 'active')`;
  betoElsewhere = { person: beto.person, membershipId };
  other.members.push(betoElsewhere);
  await as(rui.person, (tx) =>
    repo(tx).insertIdempotent(
      newExpense(other, rui, { ownership: "member", ownerMembershipId: membershipId }),
    ),
  );
});

afterAll(async () => {
  await closeDatabase();
});

function newExpense(
  where: SplitCasa,
  author: SplitMember,
  ownership: NewTransaction["ownership"],
  amountCents = 10_000,
): NewTransaction {
  return {
    transactionId: randomUUID(),
    organizerId: where.organizerId,
    kind: "expense",
    amountCents,
    categoryId: where.categoryId,
    occurredOn: `${month}-10`,
    authorMembershipId: author.membershipId,
    idempotencyKey: randomUUID(),
    ownership,
  };
}

async function recorded(ownership: NewTransaction["ownership"], amountCents = 10_000) {
  const row = await as(ana.person, (tx) =>
    repo(tx).insertIdempotent(newExpense(casa, ana, ownership, amountCents)),
  );
  return row!;
}

const forBeto = () => ({ ownership: "member" as const, ownerMembershipId: beto.membershipId });

describe("writes (BR1, BR2, BR3)", () => {
  it("records with ownership, never with the confirmation, and reads the five columns", async () => {
    const row = await recorded(forBeto());
    expect(row).toMatchObject({
      ownership: "member",
      ownerMembershipId: beto.membershipId,
      confirmationStatus: "pending",
      confirmationAnsweredAt: null,
      confirmationRevision: 0,
      ownerEnded: false,
    });
    const found = await as(ana.person, (tx) => repo(tx).findById(row.transactionId));
    expect(found).toMatchObject({ confirmationStatus: "pending", installmentCount: null });
  });

  it("setOwnership changes only de quem é; the database decides the status", async () => {
    const row = await recorded({ ownership: "split", ownerMembershipId: null });
    const changed = await as(ana.person, (tx) =>
      repo(tx).setOwnership(row.transactionId, forBeto()),
    );
    expect(changed).toMatchObject({ ownership: "member", confirmationStatus: "pending" });
    const back = await as(ana.person, (tx) =>
      repo(tx).setOwnership(row.transactionId, { ownership: "author", ownerMembershipId: "x" }),
    );
    expect(back).toMatchObject({ ownership: "author", ownerMembershipId: null });
    expect(await as(ana.person, (tx) => repo(tx).setOwnership(randomUUID(), forBeto()))).toBeNull();
  });

  it("update keeps the transaction usable after a refusal (savepoint)", async () => {
    const row = await recorded({ ownership: "split", ownerMembershipId: null });
    const after = await as(ana.person, async (tx) => {
      let refused: unknown;
      try {
        await repo(tx).update(row.transactionId, {
          amountCents: 1,
          categoryId: casa.categoryId,
          occurredOn: `${month}-11`,
          description: null,
          ownership: { ownership: "member", ownerMembershipId: ana.membershipId },
        });
      } catch (error) {
        refused = error;
      }
      return { refused, row: await repo(tx).findById(row.transactionId) };
    });
    expect(after.refused).toBeInstanceOf(LedgerRefusedError);
    expect((after.refused as LedgerRefusedError).error).toMatchObject({
      code: "VALIDATION",
      reason: "ownership.memberInvalid",
    });
    expect(after.row).toMatchObject({ amountCents: 10_000, ownership: "split" });
  });

  it("answer confirms through the restricted function and a read right after shows it (NFR1.23)", async () => {
    const row = await recorded(forBeto());
    const seen = await as(beto.person, async (tx) => {
      const count = await repo(tx).answer("transaction", row.transactionId, "confirmed", 0);
      const shares = await repo(tx).shareInputs(month, month);
      return { count, rule: shares.find((s) => s.amountCents === 10_000 && s.rule === "full") };
    });
    expect(seen.count).toBe(1);
    expect(seen.rule).toBeDefined();
  });
});

describe("the translation of each code (NFR7.14)", () => {
  it.each([
    ["22023", { code: "VALIDATION", reason: "ownership.memberInvalid" }],
    ["42501", { code: "NOT_FOUND", reason: "transaction.not_found" }],
    ["40P01", { code: "CONFLICT", reason: "confirmation.answered" }],
  ])("%s", (code, expected) => {
    expect(ledgerErrorOf({ code })).toMatchObject(expected);
  });

  it("40001 by its hint; anything else is not translated", () => {
    expect(ledgerErrorOf({ code: "40001", hint: "stale" })?.reason).toBe("confirmation.stale");
    expect(ledgerErrorOf({ code: "40001", hint: "answered" })?.reason).toBe(
      "confirmation.answered",
    );
    expect(ledgerErrorOf({ code: "23505" })).toBeNull();
    expect(ledgerErrorOf(new Error("boom"))).toBeNull();
  });

  it.each([
    ["the author answering", "author", "NOT_FOUND"],
    ["an answer at an old revision", "stale", "CONFLICT"],
    ["an invalid answer", "invalid", "VALIDATION"],
  ])("answer: %s", async (_, scenario, code) => {
    const row = await recorded(forBeto());
    const caller = scenario === "author" ? ana : beto;
    const error = await as(caller.person, (tx) =>
      repo(tx)
        .answer(
          "transaction",
          row.transactionId,
          scenario === "invalid" ? ("maybe" as "confirmed") : "confirmed",
          scenario === "stale" ? 5 : 0,
        )
        .then(
          () => null,
          (e: unknown) => e,
        ),
    );
    expect(error).toBeInstanceOf(LedgerRefusedError);
    expect((error as LedgerRefusedError).error.code).toBe(code);
  });
});

describe("the lists of NFR1.22 (BR7.5, NFR2.19)", () => {
  it("pending: only what waits for the caller, in each organizer where she is active", async () => {
    const mine = await recorded(forBeto());
    await recorded({ ownership: "member", ownerMembershipId: caio.membershipId });
    const list = await as(beto.person, (tx) => repo(tx).listMyPending());
    const ids = list.map((r) => r.transactionId);
    expect(ids).toContain(mine.transactionId);
    expect(new Set(list.map((r) => r.organizerId))).toEqual(
      new Set([casa.organizerId, other.organizerId]),
    );
    expect(list.every((r) => r.confirmationStatus === "pending")).toBe(true);
    expect(
      list.every(
        (r) =>
          r.ownerMembershipId === beto.membershipId ||
          r.ownerMembershipId === betoElsewhere.membershipId,
      ),
    ).toBe(true);
    // Caio's expense never shows for Beto, nor Beto's for Caio.
    const caios = await as(caio.person, (tx) => repo(tx).listMyPending());
    expect(caios.map((r) => r.transactionId)).not.toContain(mine.transactionId);
  });

  it("a purchase is one group: it shows once (BR5.2)", async () => {
    const purchaseId = await purchaseAs(appServer, casa, ana, {
      purchasedOn: `${month}-05`,
      ownership: "member",
      owner: caio.membershipId,
    });
    const list = await as(caio.person, (tx) => repo(tx).listMyPending());
    const ofPurchase = list.filter((r) => r.installmentPurchaseId === purchaseId);
    expect(ofPurchase).toHaveLength(1);
    expect(ofPurchase[0]).toMatchObject({ installmentNumber: 1, installmentCount: 3 });
  });

  it("refused: what the caller launched and was refused", async () => {
    const row = await recorded(forBeto());
    await as(beto.person, (tx) => repo(tx).answer("transaction", row.transactionId, "refused", 0));
    const anas = await as(ana.person, (tx) => repo(tx).listMyRefused());
    expect(anas.map((r) => r.transactionId)).toContain(row.transactionId);
    expect(anas.every((r) => r.authorMembershipId === ana.membershipId)).toBe(true);
    const betos = await as(beto.person, (tx) => repo(tx).listMyRefused());
    expect(betos.map((r) => r.transactionId)).not.toContain(row.transactionId);
  });
});

describe("share inputs (BR7.4)", () => {
  it("full, split or zero, without description nor author", async () => {
    const local = await arrangeSplitCasa(appServer, admin, ["Lia", "Rui"]);
    const [lia, rui] = local.members as [SplitMember, SplitMember];
    const put = (author: SplitMember, ownership: NewTransaction["ownership"], cents: number) =>
      as(author.person, (tx) =>
        repo(tx).insertIdempotent({
          ...newExpense(local, author, ownership, cents),
          description: "Segredo",
        }),
      );
    await put(lia, { ownership: "split", ownerMembershipId: null }, 1_000);
    await put(lia, { ownership: "author", ownerMembershipId: null }, 2_000);
    await put(rui, { ownership: "author", ownerMembershipId: null }, 3_000);
    await put(rui, { ownership: "member", ownerMembershipId: lia.membershipId }, 4_000);
    const rows = await as(lia.person, (tx) => repo(tx).shareInputs(month, month));
    const inLocal = rows.filter((r) => r.organizerId === local.organizerId);
    // Summed by organizer, month, category and rule (NFR1.23): Rui's own and the one waiting for
    // Lia are one "zero" row.
    expect(inLocal.map((r) => [r.amountCents, r.rule]).sort()).toEqual([
      [1_000, "split"],
      [2_000, "full"],
      [7_000, "zero"],
    ]);
    for (const row of inLocal) {
      expect(Object.keys(row).sort()).toEqual(
        [
          "amountCents",
          "categoryId",
          "leftOrganizer",
          "month",
          "organizerId",
          "organizerKind",
          "rule",
        ].sort(),
      );
    }
    // Lia's own Pessoal counts in full.
    expect(rows.some((r) => r.organizerKind === "personal" && r.rule === "full")).toBe(true);
  });
});

describe("totals (BR7.1, BR7.2)", () => {
  it("leave out pending and refused; the split sum counts only split", async () => {
    const local = await arrangeSplitCasa(appServer, admin, ["Lia", "Rui"]);
    const [lia, rui] = local.members as [SplitMember, SplitMember];
    const put = (ownership: NewTransaction["ownership"], cents: number) =>
      as(lia.person, (tx) => repo(tx).insertIdempotent(newExpense(local, lia, ownership, cents)));
    await put({ ownership: "split", ownerMembershipId: null }, 1_000);
    await put({ ownership: "author", ownerMembershipId: null }, 2_000);
    const confirmed = await put(
      { ownership: "member", ownerMembershipId: rui.membershipId },
      4_000,
    );
    await put({ ownership: "member", ownerMembershipId: rui.membershipId }, 8_000);
    await as(rui.person, (tx) =>
      repo(tx).answer("transaction", confirmed!.transactionId, "confirmed", 0),
    );
    const period = {
      organizerId: local.organizerId,
      fromDate: `${month}-01`,
      toDate: `${shiftMonth(month, 1)}-01`,
    };
    const totals = await as(lia.person, async (tx) => ({
      month: await repo(tx).sumByKind(period),
      byCategory: await repo(tx).sumExpensesByCategory(period),
      byMonth: await repo(tx).sumByMonth(period),
      byOrganizer: await repo(tx).sumByOrganizer(
        [local.organizerId],
        period.fromDate,
        period.toDate,
      ),
      split: await repo(tx).sumSplitExpenses(period),
    }));
    expect(totals.month.expenseCents).toBe(7_000);
    expect(totals.byCategory).toEqual([{ categoryId: local.categoryId, totalCents: 7_000 }]);
    expect(totals.byMonth).toEqual([{ month, expenseCents: 7_000 }]);
    expect(totals.byOrganizer).toEqual([
      { organizerId: local.organizerId, expenseCents: 7_000, outsideTotalCents: 8_000 },
    ]);
    expect(totals.split).toBe(1_000);
  });
});

describe("series and purchases", () => {
  it("setOwnership of a series, of its next occurrences and of a whole purchase", async () => {
    const seriesId = await seriesAs(appServer, casa, ana, { startMonth: month });
    const purchaseId = await purchaseAs(appServer, casa, ana, { purchasedOn: `${month}-05` });
    await as(ana.person, async (tx) => {
      expect(await createRecurringSeriesRepository(tx).setOwnership(seriesId, forBeto())).toBe(
        true,
      );
      expect(
        await createInstallmentPurchaseRepository(tx).setOwnership(purchaseId, forBeto()),
      ).toBe(true);
    });
    expect((await stateOf(admin, "recurring_series", seriesId)).status).toBe("pending");
    const purchase = await as(ana.person, (tx) =>
      createInstallmentPurchaseRepository(tx).findWithInstallments(purchaseId),
    );
    expect(purchase?.purchase).toMatchObject({
      ownership: "member",
      confirmationStatus: "pending",
    });
    const [installments] = await admin<{ statuses: string[] }[]>`
      select array_agg(confirmation_status order by installment_number) as statuses
      from app.transaction where installment_purchase_id = ${purchaseId}`;
    expect(installments?.statuses).toEqual(["pending", "pending", "pending"]);
  });
});

describe("the exit (BR6.1)", () => {
  it("refusePendingOnExit runs in the transaction of the exit", async () => {
    const local = await arrangeSplitCasa(appServer, admin, ["Lia", "Rui"]);
    const [lia, rui] = local.members as [SplitMember, SplitMember];
    const row = await as(lia.person, (tx) =>
      repo(tx).insertIdempotent(
        newExpense(local, lia, { ownership: "member", ownerMembershipId: rui.membershipId }),
      ),
    );
    const refused = await as(rui.person, async (tx) => {
      await tx.execute(sqlEnd(rui.membershipId));
      return repo(tx).refusePendingOnExit(rui.membershipId);
    });
    expect(refused).toBe(1);
    const listed = await as(lia.person, (tx) => repo(tx).listMyRefused());
    expect(listed.find((r) => r.transactionId === row!.transactionId)).toMatchObject({
      ownerEnded: true,
    });
    // Called again later for a membership already handled: 0.
    expect(await as(lia.person, (tx) => repo(tx).refusePendingOnExit(rui.membershipId))).toBe(0);
  });
});

function sqlEnd(membershipId: string) {
  return sql`select app.end_membership(${membershipId}::uuid, 'left')`;
}
