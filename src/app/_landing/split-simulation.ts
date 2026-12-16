// Intent 261211, Step 18 (FR2.1, NFR1): the math of the landing page's split simulator. It is the
// app's own rule, `splitProportionally` (the Divisão, BR2.4): integer cents and basis points, never
// floating point. Nothing is stored or sent; this is a pure function of the three typed amounts.
import {
  FULL_PROPORTION_BASIS_POINTS,
  MAX_TRANSACTION_CENTS,
  splitCents,
  splitProportionally,
} from "@/shared-kernel/money";

export interface SimulatedShare {
  /** The part of the bill by income, in integer cents. */
  shareCents: number;
  /** Hundredths of a percentage point; the two add up to 10000. */
  proportionBasisPoints: number;
  /** The part of the bill split half and half, in integer cents. */
  halfCents: number;
}

export type SplitSimulation =
  | { kind: "ok"; higher: SimulatedShare; lower: SimulatedShare }
  | { kind: "missing-bill" }
  | { kind: "missing-income" }
  | { kind: "too-large" };

export interface SplitSimulationInput {
  higherCents: number;
  lowerCents: number;
  billCents: number;
}

/**
 * The part of each person in the bill, by income and half and half. The leftover cent of an odd
 * bill goes to the first income on a tie, in both splits, so the parts always add up to the bill.
 */
export function simulateSplit({
  higherCents,
  lowerCents,
  billCents,
}: SplitSimulationInput): SplitSimulation {
  const amounts = [higherCents, lowerCents, billCents];
  if (amounts.some((cents) => !Number.isSafeInteger(cents) || cents > MAX_TRANSACTION_CENTS)) {
    return { kind: "too-large" };
  }
  // The typed amounts are never negative (parseAmountInput); a negative one counts as missing.
  if (billCents <= 0) return { kind: "missing-bill" };
  if (higherCents <= 0 && lowerCents <= 0) return { kind: "missing-income" };
  if (higherCents < 0 || lowerCents < 0) return { kind: "missing-income" };

  // Equal incomes break the tie by the id ("a" first), so the first field takes the leftover cent.
  const [higher, lower] = splitProportionally(billCents, [
    { id: "a", incomeCents: higherCents, consentAcceptedAt: "" },
    { id: "b", incomeCents: lowerCents, consentAcceptedAt: "" },
  ]);
  const [smallHalf, largeHalf] = splitCents(billCents, 2);
  return {
    kind: "ok",
    higher: {
      shareCents: higher!.shareCents,
      proportionBasisPoints: higher!.proportionBasisPoints,
      halfCents: largeHalf!,
    },
    lower: {
      shareCents: lower!.shareCents,
      proportionBasisPoints: lower!.proportionBasisPoints,
      halfCents: smallHalf!,
    },
  };
}

/** A CSS width from basis points, with string arithmetic only: 5910 → "59.10%". */
export function basisPointsWidth(basisPoints: number): string {
  const clamped = Math.min(Math.max(Math.trunc(basisPoints), 0), FULL_PROPORTION_BASIS_POINTS);
  const remainder = clamped % 100;
  return `${(clamped - remainder) / 100}.${String(remainder).padStart(2, "0")}%`;
}
