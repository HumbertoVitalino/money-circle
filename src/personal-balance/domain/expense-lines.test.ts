import { describe, expect, it } from "vitest";
import type { ExpenseViewV2, OwnershipV2 } from "@/ledger/contracts/ledger-port.v2";
import { filterLines, monthExpenseLines } from "./expense-lines";
import type { OrganizerMonthShare } from "./share-lines";

// Intent 261206, U4 (BR5.4, BR5.5): the marks of the month list, the distributed value of a
// split expense, the summary row of an organizer she left, and the filters with their footer.
const M = "2026-03";
const ME = "m-me";
const ANA = "m-ana";

function expense(
  id: string,
  amountCents: number,
  ownership: OwnershipV2 | null,
  extra: Partial<ExpenseViewV2> = {},
): ExpenseViewV2 {
  return {
    transactionId: id,
    organizerId: "casa",
    amountCents,
    categoryId: "mercado",
    occurredOn: `${M}-10`,
    description: null,
    authorMembershipId: ANA,
    ownership,
    recurring: false,
    installment: null,
    card: null,
    ...extra,
  };
}

function share(extra: Partial<OrganizerMonthShare>): OrganizerMonthShare {
  return {
    organizerId: "casa",
    month: M,
    organizerKind: "shared",
    left: false,
    quotaSource: "complete",
    wholeCents: 0,
    splitByCategory: [],
    splitTotalCents: 0,
    quotaCents: 0,
    myShareCents: 0,
    byCategory: [],
    partial: [],
    ...extra,
  };
}

const member = (owner: string, confirmation: "pending" | "confirmed" | "refused"): OwnershipV2 => ({
  kind: "member",
  ownerMembershipId: owner,
  confirmation,
  confirmationRevision: 0,
  ownerEnded: false,
});

const viewers = new Map([["casa", ME]]);

describe("an expense paid with a benefit (intent 261206, U7; BR2.3)", () => {
  const vr = { benefitId: "vr-1", kind: "vr" as const };

  it("AC6.2.2: R$ 90,00 Só minha in the Casa paid with the VR keeps its mark and counts zero", () => {
    const lines = monthExpenseLines(
      [
        expense("t1", 9_000, { kind: "author" }, { authorMembershipId: ME, paidWithBenefit: vr }),
        expense("t2", 1_000, { kind: "author" }, { authorMembershipId: ME }),
      ],
      [share({})],
      viewers,
    );
    expect(lines.ok && lines.value.map((l) => [l.mark, l.myValueCents])).toEqual([
      ["mine", 0],
      ["mine", 1_000],
    ]);
  });

  it("AC6.2.1: R$ 60,00 of Pessoal paid with the VR counts zero; masked marks too", () => {
    const lines = monthExpenseLines(
      [
        expense("t1", 6_000, null, { organizerId: "pessoal", paidWithBenefit: vr }),
        expense("t2", 500, null, { organizerId: "pessoal", paidWithBenefit: "other" }),
      ],
      [share({ organizerId: "pessoal", organizerKind: "personal", quotaSource: "personal" })],
      new Map([["pessoal", ME]]),
    );
    expect(lines.ok && lines.value.map((l) => [l.mark, l.myValueCents])).toEqual([
      ["personal", 0],
      ["personal", 0],
    ]);
  });
});

function lines(expenses: ExpenseViewV2[], organizers: OrganizerMonthShare[]) {
  const result = monthExpenseLines(expenses, organizers, viewers);
  if (!result.ok) throw new Error("overflow");
  return result.value;
}

describe("marks and values (BR5.4)", () => {
  it("gives each situation its mark, and zero to what does not count", () => {
    const result = lines(
      [
        expense("a", 100, { kind: "author" }, { authorMembershipId: ME }),
        expense("b", 200, { kind: "author" }),
        expense("c", 300, member(ME, "confirmed")),
        expense("d", 400, member(ME, "pending")),
        expense("e", 500, member(ME, "refused")),
        expense("f", 600, member(ANA, "confirmed"), { authorMembershipId: ME }),
        expense("g", 700, member(ANA, "pending"), { authorMembershipId: ME }),
        expense("h", 800, member(ANA, "refused"), { authorMembershipId: ME }),
      ],
      [share({})],
    );
    expect(result.map((l) => [l.transactionId, l.mark, l.myValueCents])).toEqual([
      ["a", "mine", 100],
      ["b", "someone-else", 0],
      ["c", "mine", 300],
      ["d", "pending-mine", 0],
      ["e", "refused-mine", 0],
      ["f", "someone-else", 0],
      ["g", "pending-other", 0],
      ["h", "refused-other", 0],
    ]);
    expect(result.find((l) => l.transactionId === "g")?.ownerMembershipId).toBe(ANA);
  });

  it("a personal organizer counts whole", () => {
    const result = lines(
      [expense("p", 999, null, { organizerId: "pessoal" })],
      [share({ organizerId: "pessoal", organizerKind: "personal", quotaSource: "personal" })],
    );
    expect(result[0]).toMatchObject({ mark: "personal", myValueCents: 999 });
  });

  it("split expenses get the distributed part of the whole month", () => {
    const result = lines(
      [
        expense("s1", 100, { kind: "split" }, { occurredOn: `${M}-01` }),
        expense("s2", 100, { kind: "split" }, { occurredOn: `${M}-02` }),
        expense("s3", 100, { kind: "split" }, { categoryId: "saude" }),
      ],
      [
        share({
          quotaCents: 100,
          myShareCents: 100,
          splitByCategory: [
            { categoryId: "mercado", splitCents: 200 },
            { categoryId: "saude", splitCents: 100 },
          ],
        }),
      ],
    );
    expect(result.map((l) => [l.transactionId, l.mark, l.myValueCents])).toEqual([
      ["s1", "split", 34],
      ["s2", "split", 33],
      ["s3", "split", 33],
    ]);
  });

  it("while the Divisão waits, a split expense is marked and counts zero", () => {
    const result = lines(
      [expense("s", 100, { kind: "split" })],
      [share({ quotaSource: "waiting" })],
    );
    expect(result[0]).toMatchObject({ mark: "split-waiting", myValueCents: 0 });
  });

  it("an organizer she left is one summary row; a frozen orphan quota keeps its row", () => {
    const result = lines(
      [],
      [
        share({ organizerId: "x", left: true, myShareCents: 450 }),
        share({ organizerId: "y", left: true, myShareCents: 0 }),
        share({ organizerId: "z", quotaSource: "frozen", quotaCents: 70, myShareCents: 70 }),
      ],
    );
    expect(result.map((l) => [l.organizerId, l.mark, l.myValueCents, l.transactionId])).toEqual([
      ["z", "split", 70, null],
      ["x", "left-organizer", 450, null],
    ]);
  });
});

describe("filters and footer (BR5.5)", () => {
  const names = new Map([
    ["mercado", "Mercado"],
    ["mercado-2", "mércado "],
    ["saude", "Saúde"],
  ]);
  const all = lines(
    [
      expense("a", 100, { kind: "author" }, { authorMembershipId: ME }),
      expense("b", 50, { kind: "author" }, { authorMembershipId: ME, categoryId: "saude" }),
      expense("c", 30, null, {
        organizerId: "pessoal",
        categoryId: "mercado-2",
      }),
    ],
    [
      share({}),
      share({ organizerId: "pessoal", organizerKind: "personal", quotaSource: "personal" }),
      share({ organizerId: "x", left: true, myShareCents: 20 }),
    ],
  );

  it("without filter, the footer is my part of the month", () => {
    expect(filterLines(all, {}, names)).toMatchObject({ ok: true, value: { footerCents: 200 } });
  });

  it("the category filter uses the key and leaves the summary row out", () => {
    const result = filterLines(all, { categoryName: "MERCADO" }, names);
    expect(result.ok && result.value.lines.map((l) => l.transactionId)).toEqual(["a", "c"]);
    expect(result.ok && result.value.footerCents).toBe(130);
  });

  it("the organizer filter keeps that organizer's summary row", () => {
    const result = filterLines(all, { organizerId: "x" }, names);
    expect(result.ok && result.value).toEqual({
      lines: [expect.objectContaining({ mark: "left-organizer" })],
      footerCents: 20,
    });
  });

  it("a filter without lines answers an empty list", () => {
    expect(filterLines(all, { categoryName: "Lazer" }, names)).toEqual({
      ok: true,
      value: { lines: [], footerCents: 0 },
    });
  });
});
