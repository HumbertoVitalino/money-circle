import { beforeAll, describe, expect, it } from "vitest";
import { splitCents } from "@/shared-kernel/money";
import { adminSql, appServerSql } from "../support/db";
import { arrangeCard, arrangePurchase, installmentsOf } from "../support/ledger";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// BR17.2, BR17.3, NFR5.2: the installments written by app.write_installments, in integer cents,
// with the first month decided by the closing day kept in the purchase.
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
});

async function purchase(input: {
  total: number;
  count: number;
  purchasedOn: string;
  closingDay?: number;
}) {
  const closingDay = input.closingDay ?? 5;
  const cardId = await arrangeCard(appServer, ana, { closingDay });
  const purchaseId = await arrangePurchase(appServer, ana, {
    organizerId: ana.space.organizerId,
    authorMembershipId: ana.space.membershipId,
    categoryId: ana.space.expenseCategoryId,
    cardId,
    closingDay,
    totalAmountCents: input.total,
    installmentCount: input.count,
    purchasedOn: input.purchasedOn,
  });
  const [row] = await admin<{ first: string }[]>`
    select first_installment_month as first from app.installment_purchase where id = ${purchaseId}`;
  return { installments: await installmentsOf(admin, purchaseId), first: row!.first };
}

describe("installment amounts (BR17.3, NFR5.2)", () => {
  it.each([
    [10_000, 3, [3333, 3333, 3334]],
    [2, 2, [1, 1]],
    [999_999_999, 24, [...Array<number>(23).fill(41_666_666), 41_666_681]],
  ])(
    "splits %i cents in %i installments exactly, as splitCents does",
    async (total, count, expected) => {
      const { installments } = await purchase({ total, count, purchasedOn: "2027-01-02" });
      const amounts = installments.map((i) => i.amount);
      expect(amounts).toEqual(expected);
      // The preview of the application computes the very same split (security-design.md).
      expect(amounts).toEqual(splitCents(total, count));
      expect(amounts.reduce((sum, value) => sum + value, 0)).toBe(total);
      expect(installments.map((i) => i.number)).toEqual(
        Array.from({ length: count }, (_, i) => i + 1),
      );
    },
  );
});

describe("installment months and dates (BR17.2)", () => {
  it("starts in the purchase month up to the closing day, and in the next month after it", async () => {
    expect((await purchase({ total: 300, count: 3, purchasedOn: "2027-03-05" })).first).toBe(
      "2027-03",
    );
    expect((await purchase({ total: 300, count: 3, purchasedOn: "2027-03-06" })).first).toBe(
      "2027-04",
    );
  });

  it("uses the last day as the closing day 31 of shorter months", async () => {
    const february = await purchase({
      total: 300,
      count: 3,
      purchasedOn: "2027-02-28",
      closingDay: 31,
    });
    expect(february.first).toBe("2027-02");
    const april = await purchase({
      total: 300,
      count: 3,
      purchasedOn: "2027-04-30",
      closingDay: 31,
    });
    expect(april.first).toBe("2027-04");
  });

  it("puts each installment on the purchase day of its month, or the last day of shorter months", async () => {
    const { installments, first } = await purchase({
      total: 400,
      count: 4,
      purchasedOn: "2027-01-31",
      closingDay: 10,
    });
    expect(first).toBe("2027-02");
    expect(installments.map((i) => i.date)).toEqual([
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
      "2027-05-31",
    ]);
  });
});
