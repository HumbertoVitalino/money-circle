import { describe, expect, it } from "vitest";
import {
  FULL_PROPORTION_BASIS_POINTS,
  InvalidMoneyError,
  MAX_TRANSACTION_CENTS,
  type ProportionalInput,
  splitProportionally,
} from "./money";

// BR2.4 (intent 261206, U1), NFR3.2: the proportional split of the SharedKernel, exact in integer
// cents; ties of equal incomes go to the earliest consent, then to the smallest membership id.

const at = (second: number) => `2026-11-01T10:00:${String(second).padStart(2, "0")}.000000Z`;

function incomes(...values: number[]): ProportionalInput[] {
  return values.map((incomeCents, index) => ({
    id: `m${index}`,
    incomeCents,
    consentAcceptedAt: at(index),
  }));
}

/** A small deterministic generator (mulberry32), so a failing case can be repeated. */
function generator(seed: number) {
  let state = seed >>> 0;
  return (max: number) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const unit = ((t ^ (t >>> 14)) >>> 0) % 1_000_000;
    return Math.floor((unit * (max + 1)) / 1_000_000);
  };
}

describe("splitProportionally (BR20.8)", () => {
  it("gives 60% / R$ 1.920,00 and 40% / R$ 1.280,00 (AC5.4.1)", () => {
    expect(splitProportionally(320_000, incomes(600_000, 400_000))).toEqual([
      { id: "m0", proportionBasisPoints: 6_000, shareCents: 192_000 },
      { id: "m1", proportionBasisPoints: 4_000, shareCents: 128_000 },
    ]);
  });

  it("gives the leftover centavo to the 70% (AC5.4.2)", () => {
    const shares = splitProportionally(10_001, incomes(300_000, 700_000));
    expect(shares.map((s) => s.shareCents)).toEqual([3_000, 7_001]);
    expect(shares.map((s) => s.proportionBasisPoints)).toEqual([3_000, 7_000]);
  });

  it("with equal incomes, the centavo goes to the earliest consent (BR2.4)", () => {
    const later = { id: "a", incomeCents: 500_000, consentAcceptedAt: at(9) };
    const earlier = { id: "b", incomeCents: 500_000, consentAcceptedAt: at(1) };
    expect(splitProportionally(10_001, [later, earlier]).map((s) => s.shareCents)).toEqual([
      5_000, 5_001,
    ]);
    // Same consent instant: the smallest membership id decides, so the result never changes.
    const same = [
      { id: "z", incomeCents: 1, consentAcceptedAt: at(0) },
      { id: "y", incomeCents: 1, consentAcceptedAt: at(0) },
    ];
    expect(splitProportionally(1, same).map((s) => s.shareCents)).toEqual([0, 1]);
  });

  it("gives several leftover centavos one by one, by income, consent and id (BR2.4)", () => {
    // 4167/1666/4167 bp of the integration scenario: R$ 0,02 over three members, two tied.
    const members = [
      { id: "c", incomeCents: 500_000, consentAcceptedAt: at(5) },
      { id: "b", incomeCents: 200_000, consentAcceptedAt: at(1) },
      { id: "a", incomeCents: 500_000, consentAcceptedAt: at(5) },
    ];
    expect(splitProportionally(2, members).map((s) => s.shareCents)).toEqual([1, 0, 1]);
    expect(splitProportionally(5, members).map((s) => s.shareCents)).toEqual([2, 0, 3]);
    expect(splitProportionally(0, members).map((s) => s.proportionBasisPoints)).toEqual([
      4_167, 1_666, 4_167,
    ]);
  });

  it("gives zero shares and still 100% of proportions when nothing is split", () => {
    const shares = splitProportionally(0, incomes(1, 2, 3));
    expect(shares.map((s) => s.shareCents)).toEqual([0, 0, 0]);
    expect(shares.reduce((sum, s) => sum + s.proportionBasisPoints, 0)).toBe(
      FULL_PROPORTION_BASIS_POINTS,
    );
  });

  it("stays exact with the largest values, beyond the integer range of a float product", () => {
    const total = 10_000 * MAX_TRANSACTION_CENTS; // 10.000 transactions of the maximum
    const shares = splitProportionally(
      total,
      incomes(MAX_TRANSACTION_CENTS, MAX_TRANSACTION_CENTS - 1, 1),
    );
    expect(shares.reduce((sum, s) => sum + s.shareCents, 0)).toBe(total);
    expect(shares[2]!.shareCents).toBe(5_000);
    expect(shares[0]!.shareCents).toBeGreaterThan(shares[1]!.shareCents);
  });

  it("refuses a negative or fractional total, a negative income and incomes adding up to zero", () => {
    expect(() => splitProportionally(-1, incomes(1))).toThrow(InvalidMoneyError);
    expect(() => splitProportionally(1.5, incomes(1))).toThrow(InvalidMoneyError);
    expect(() => splitProportionally(100, incomes(-1, 2))).toThrow(InvalidMoneyError);
    expect(() => splitProportionally(100, incomes(1.5, 2))).toThrow(InvalidMoneyError);
    // Intent 261206, U2 (BR3.6): an income of zero is accepted; every income at zero is not.
    expect(() => splitProportionally(100, incomes(0, 0))).toThrow(InvalidMoneyError);
    expect(splitProportionally(100, [])).toEqual([]);
  });

  it("an income of zero gets 0% and share zero, never a leftover centavo (U2, BR3.6)", () => {
    // 1 centavo over 3: the leftover goes to the larger incomes, never to the zero.
    const shares = splitProportionally(1, incomes(0, 1, 1));
    expect(shares.map((s) => s.shareCents)).toEqual([0, 1, 0]);
    expect(shares[0]!.proportionBasisPoints).toBe(0);
    expect(shares.reduce((sum, s) => sum + s.proportionBasisPoints, 0)).toBe(10_000);
    // A zero with the earliest consent still gets nothing.
    const earliest = [
      { id: "a", incomeCents: 0, consentAcceptedAt: at(0) },
      { id: "b", incomeCents: 3, consentAcceptedAt: at(5) },
      { id: "c", incomeCents: 3, consentAcceptedAt: at(6) },
      { id: "d", incomeCents: 3, consentAcceptedAt: at(7) },
    ];
    const result = splitProportionally(2, earliest);
    expect(result.map((s) => s.shareCents)).toEqual([0, 1, 1, 0]);
    expect(result.map((s) => s.proportionBasisPoints)).toEqual([0, 3_334, 3_333, 3_333]);
  });

  it("property: an income of zero never gets a share nor a proportion (U2, D-01)", () => {
    const next = generator(20261207);
    for (let run = 0; run < 2_000; run += 1) {
      const count = 2 + next(8);
      const list = Array.from({ length: count }, (_, index) => ({
        id: `m${index}`,
        // About a third of the incomes are zero; at least one is not.
        incomeCents:
          index === 0 ? 1 + next(1_000) : next(2) === 0 ? 0 : 1 + next(MAX_TRANSACTION_CENTS - 1),
        consentAcceptedAt: at(next(59)),
      }));
      const total = next(50_000_000_000);
      const shares = splitProportionally(total, list);
      expect(shares.reduce((sum, s) => sum + s.shareCents, 0)).toBe(total);
      expect(shares.reduce((sum, s) => sum + s.proportionBasisPoints, 0)).toBe(10_000);
      for (const [index, income] of list.entries()) {
        if (income.incomeCents === 0) {
          expect(shares[index]).toMatchObject({ shareCents: 0, proportionBasisPoints: 0 });
        }
      }
    }
  });

  it("property: shares add up to the total and the leftover follows the rule (NFR9.25)", () => {
    const next = generator(20261203);
    for (let run = 0; run < 2_000; run += 1) {
      const count = 1 + next(9);
      const list = Array.from({ length: count }, (_, index) => ({
        id: `m${index}`,
        // Few distinct values, so ties happen often.
        incomeCents: 1 + next(3) * (1 + next(MAX_TRANSACTION_CENTS - 1)),
        consentAcceptedAt: at(next(59)),
      }));
      const total = next(2) === 0 ? 0 : next(50_000_000_000);
      const shares = splitProportionally(total, list);

      expect(shares.reduce((sum, s) => sum + s.shareCents, 0)).toBe(total);
      expect(shares.reduce((sum, s) => sum + s.proportionBasisPoints, 0)).toBe(10_000);
      const sum = list.reduce((acc, i) => acc + BigInt(i.incomeCents), 0n);
      const floors = list.map((i) => Number((BigInt(total) * BigInt(i.incomeCents)) / sum));
      const got = shares.map((s, index) => s.shareCents - floors[index]!);
      expect(got.every((extra) => extra === 0 || extra === 1)).toBe(true);
      // Whoever got a leftover centavo comes, in the rule's order, before whoever did not.
      const rank = [...list].sort(
        (a, b) =>
          b.incomeCents - a.incomeCents ||
          (a.consentAcceptedAt < b.consentAcceptedAt
            ? -1
            : a.consentAcceptedAt > b.consentAcceptedAt
              ? 1
              : 0) ||
          (a.id < b.id ? -1 : 1),
      );
      const extras = rank.map((i) => got[list.indexOf(i)]);
      expect(extras).toEqual([...extras].sort((a, b) => b! - a!));
    }
  });
});
