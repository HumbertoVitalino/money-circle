// The example of how an account is divided (intent 261220; FR1.4, FR6.3), worked out by the same
// rule of the Divisão, in integer cents, so the text can never say one thing and the product do
// another. When there are other ways to divide, this is the only place to change.
import { splitProportionally } from "@/shared-kernel/money";

export const SPLIT_RULE_TEXT = "A conta é dividida na proporção do que cada um recebe.";

const EXAMPLE_TOTAL_CENTS = 100_000;
const EXAMPLE_INCOMES_CENTS = [300_000, 200_000] as const;

export interface SplitExample {
  totalCents: number;
  people: { incomeCents: number; shareCents: number }[];
}

/** Two people and one bill in round numbers. */
export function splitExample(): SplitExample {
  const shares = splitProportionally(
    EXAMPLE_TOTAL_CENTS,
    EXAMPLE_INCOMES_CENTS.map((incomeCents, index) => ({
      id: String(index),
      incomeCents,
      consentAcceptedAt: "2026-01-01T12:00:00.000Z",
    })),
  );
  return {
    totalCents: EXAMPLE_TOTAL_CENTS,
    people: EXAMPLE_INCOMES_CENTS.map((incomeCents, index) => ({
      incomeCents,
      shareCents: shares[index]!.shareCents,
    })),
  };
}
