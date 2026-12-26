import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createCategoryRepository } from "@/categories/infrastructure/category-repository";
import { createSharingSettingsRepository } from "@/income-split/infrastructure/sharing-settings-repository";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import {
  createIncomeSourceRepository,
  MissingProfileError,
} from "@/personal-income/infrastructure/income-source-repository";
import { closeDatabase } from "@/platform/db/client";
import { sqlStateOf } from "@/platform/db/errors";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { addMonths } from "@/shared-kernel/month-ref";
import { adminSql, appServerSql, createAuthUser, type TestPerson } from "../support/db";
import {
  arrangeExpense,
  arrangeSplitCasa,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth } from "../support/ledger";

// Intent 261206, U1 (BR1.4–BR1.9, BR3.1, BR4.1, NFR3.6): the repositories against the local
// Supabase, through withPersonTransaction exactly as the use cases run them. Each operation of the
// sources; a change in the same month replacing the row; the month sum with two sources and with
// an ended one; a write without the profile failing; the new consent; the Ledger without incomes.
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let ana: SplitMember;
let beto: SplitMember;
let month: string;

const as = <T>(person: TestPerson, work: (tx: PersonTx) => Promise<T>) =>
  withPersonTransaction(person, work);

beforeAll(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
  [ana, beto] = casa.members as [SplitMember, SplitMember];
  month = await currentMonth(admin);
});

afterAll(async () => {
  await closeDatabase();
});

describe("IncomeSourceRepository (BR1.4–BR1.9)", () => {
  it("creates, lists, changes, ends and deletes the person's own sources", async () => {
    const past = addMonths(month, -2);
    const created = await as(ana.person, (tx) =>
      createIncomeSourceRepository(tx).create({
        name: "Salário",
        startMonth: past,
        amountCents: 500_000,
      }),
    );
    expect(created).toMatchObject({ name: "Salário", startMonth: past, endMonth: null });

    // BR1.6, NFR3.6: changing twice in the same month replaces the same row.
    for (const cents of [600_000, 650_000]) {
      expect(
        await as(ana.person, (tx) =>
          createIncomeSourceRepository(tx).setAmount(created.sourceId, month, cents),
        ),
      ).toBe(true);
    }
    const listed = await as(ana.person, (tx) => createIncomeSourceRepository(tx).listMine());
    expect(listed.sources.map((s) => s.sourceId)).toEqual([created.sourceId]);
    expect(listed.amounts).toEqual([
      { sourceId: created.sourceId, fromMonth: past, amountCents: 500_000 },
      { sourceId: created.sourceId, fromMonth: month, amountCents: 650_000 },
    ]);

    expect(
      await as(ana.person, (tx) =>
        createIncomeSourceRepository(tx).setEnd(created.sourceId, month),
      ),
    ).toBe(true);
    expect(
      await as(ana.person, (tx) => createIncomeSourceRepository(tx).findMine(created.sourceId)),
    ).toMatchObject({ endMonth: month });
    expect(
      await as(ana.person, (tx) => createIncomeSourceRepository(tx).delete(created.sourceId)),
    ).toBe(true);
    const [left] = await admin<{ rows: number }[]>`
      select count(*)::int as rows from app.income_source_amount where source_id = ${created.sourceId}`;
    expect(left?.rows).toBe(0);
  });

  it("another person's source is not found, not changed and not deleted", async () => {
    const created = await as(ana.person, (tx) =>
      createIncomeSourceRepository(tx).create({ name: "Bico", startMonth: month, amountCents: 1 }),
    );
    await as(beto.person, async (tx) => {
      const repository = createIncomeSourceRepository(tx);
      expect(await repository.findMine(created.sourceId)).toBeNull();
      expect(await repository.setAmount(created.sourceId, month, 2)).toBe(false);
      expect(await repository.setEnd(created.sourceId, month)).toBe(false);
      expect(await repository.delete(created.sourceId)).toBe(false);
    });
  });

  it("sums the month with two sources and leaves out an ended one (BR1.9)", async () => {
    const person = await createAuthUser("soma");
    await admin`insert into app.user_profile (person_id, display_name, email, activated_at)
                values (${person.id}, 'Soma', ${person.email}, now())`;
    const before = addMonths(month, -3);
    await as(person, async (tx) => {
      const repository = createIncomeSourceRepository(tx);
      await repository.create({ name: "Salário", startMonth: before, amountCents: 300_000 });
      await repository.create({ name: "Aluguel", startMonth: month, amountCents: 200_000 });
      const ended = await repository.create({
        name: "Antigo",
        startMonth: before,
        amountCents: 900_000,
      });
      await repository.setEnd(ended.sourceId, addMonths(month, -2));
    });
    const totals = await as(person, (tx) =>
      createIncomeSourceRepository(tx).monthTotals(before, month),
    );
    expect(totals).toEqual([
      { month: before, totalCents: 1_200_000 },
      { month: addMonths(month, -2), totalCents: 1_200_000 },
      { month: addMonths(month, -1), totalCents: 300_000 },
      { month, totalCents: 500_000 },
    ]);
    expect(await as(person, (tx) => createIncomeSourceRepository(tx).countOpen(month))).toBe(2);
  });

  it("a write without the profile row fails with MissingProfileError (42501)", async () => {
    const person = await createAuthUser("sem-perfil");
    await expect(
      as(person, (tx) =>
        createIncomeSourceRepository(tx).create({ name: "X", startMonth: month, amountCents: 1 }),
      ),
    ).rejects.toBeInstanceOf(MissingProfileError);
  });
});

describe("SharingSettingsRepository.giveConsent (BR3.1)", () => {
  it("creates the consent with 'proportion' and the server's time, once", async () => {
    const before = new Date();
    const first = await as(beto.person, (tx) =>
      createSharingSettingsRepository(tx).giveConsent({
        membershipId: beto.membershipId,
        organizerId: casa.organizerId,
      }),
    );
    const again = await as(beto.person, (tx) =>
      createSharingSettingsRepository(tx).giveConsent({
        membershipId: beto.membershipId,
        organizerId: casa.organizerId,
      }),
    );
    expect([first, again]).toEqual([true, false]);
    const own = await as(beto.person, (tx) =>
      createSharingSettingsRepository(tx).findOwn(beto.membershipId),
    );
    expect(own?.visibility).toBe("proportion");
    expect(own!.consentAcceptedAt.getTime()).toBeGreaterThanOrEqual(before.getTime() - 5_000);
  });

  it("the consent of another person's membership is not written", async () => {
    await expect(
      as(ana.person, (tx) =>
        createSharingSettingsRepository(tx).giveConsent({
          membershipId: beto.membershipId,
          organizerId: casa.organizerId,
        }),
      ),
    ).rejects.toSatisfy((error: unknown) => sqlStateOf(error) === "42501");
  });
});

describe("Ledger and Categories without incomes (BR4.1)", () => {
  it("the totals and the categories carry only expenses", async () => {
    await arrangeExpense(admin, casa, { month, amountCents: 7_000, day: 1 });
    const totals = await as(ana.person, (tx) =>
      createTransactionRepository(tx).sumByKind({
        organizerId: casa.organizerId,
        fromDate: `${month}-01`,
        toDate: `${addMonths(month, 1)}-01`,
      }),
    );
    expect(totals).toEqual({ expenseCents: 7_000 });
    const all = await as(ana.person, (tx) =>
      createCategoryRepository(tx).listAll(casa.organizerId),
    );
    expect(new Set(all.map((c) => c.kind))).toEqual(new Set(["expense"]));
  });
});
