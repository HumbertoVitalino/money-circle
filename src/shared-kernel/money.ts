// Money in integer cents (NFR5). Never floating point: every value is a safe integer and every
// operation refuses a result outside the safe integer range.

/** R$ 9.999.999,99, the largest amount of a single transaction (BR4.1). */
export const MAX_TRANSACTION_CENTS = 999_999_999;

export class InvalidMoneyError extends Error {
  override readonly name = "InvalidMoneyError";
  constructor() {
    super("Money must be an integer number of cents within the safe integer range");
  }
}

export class Money {
  private constructor(readonly cents: number) {}

  static ofCents(cents: number): Money {
    if (!Number.isSafeInteger(cents)) throw new InvalidMoneyError();
    return new Money(cents);
  }

  static zero(): Money {
    return new Money(0);
  }

  add(other: Money): Money {
    return Money.ofCents(this.cents + other.cents);
  }

  subtract(other: Money): Money {
    return Money.ofCents(this.cents - other.cents);
  }

  /** Whether this is a valid amount for one transaction: R$ 0,01 to R$ 9.999.999,99. */
  isValidTransactionAmount(): boolean {
    return this.cents >= 1 && this.cents <= MAX_TRANSACTION_CENTS;
  }

  equals(other: Money): boolean {
    return this.cents === other.cents;
  }
}

/**
 * BR17.3, NFR5.2: splits `totalCents` in `parts` integer amounts. Each one is the total divided
 * by the parts, rounded down to the cent; the last one takes the difference, so they always add
 * up to the total. Integer arithmetic only: (total − remainder) is a multiple of `parts`.
 */
export function splitCents(totalCents: number, parts: number): number[] {
  if (!Number.isSafeInteger(totalCents) || totalCents < 0) throw new InvalidMoneyError();
  if (!Number.isSafeInteger(parts) || parts < 1) throw new RangeError("Invalid number of parts");
  const remainder = totalCents % parts;
  const base = (totalCents - remainder) / parts;
  return Array.from({ length: parts }, (_, index) =>
    index === parts - 1 ? totalCents - base * (parts - 1) : base,
  );
}

/** Intent 261206, U4 (NFR3.24): a sum or a value outside the safe integer range. */
export type CentsResult = { ok: true; cents: number } | { ok: false; error: "OVERFLOW" };

const overflow: CentsResult = { ok: false, error: "OVERFLOW" };

/**
 * U4 (NFR3.24): cents read from the database as `bigint` (or its text), converted without
 * `Number()` losing precision: a value outside the safe integer range, or that is not an integer,
 * is OVERFLOW instead of a rounded number.
 */
export function centsFromDb(value: bigint | string | number): CentsResult {
  let big: bigint;
  try {
    if (typeof value === "number") {
      if (!Number.isSafeInteger(value)) return overflow;
      return { ok: true, cents: value };
    }
    if (typeof value === "string" && !/^-?\d+$/.test(value.trim())) return overflow;
    big = typeof value === "bigint" ? value : BigInt(value.trim());
  } catch {
    return overflow;
  }
  if (big > BigInt(Number.MAX_SAFE_INTEGER) || big < BigInt(Number.MIN_SAFE_INTEGER)) {
    return overflow;
  }
  return { ok: true, cents: Number(big) };
}

/** U4 (NFR3.24): a + b, or OVERFLOW outside the safe integer range; never a rounded number. */
export function addCents(a: number, b: number): CentsResult {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)) return overflow;
  const sum = a + b;
  return Number.isSafeInteger(sum) ? { ok: true, cents: sum } : overflow;
}

/** U4 (NFR3.24): a − b, or OVERFLOW outside the safe integer range. */
export function subCents(a: number, b: number): CentsResult {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)) return overflow;
  const difference = a - b;
  return Number.isSafeInteger(difference) ? { ok: true, cents: difference } : overflow;
}

/** U4: the sum of many cents, or OVERFLOW as soon as a partial sum leaves the safe range. */
export function sumCents(values: readonly number[]): CentsResult {
  let total: CentsResult = { ok: true, cents: 0 };
  for (const value of values) {
    total = addCents(total.cents, value);
    if (!total.ok) return total;
  }
  return total;
}

/** Sums cents exactly; throws when the total leaves the safe integer range. */
export function sumMoney(values: readonly Money[]): Money {
  return values.reduce((total, value) => total.add(value), Money.zero());
}

/** 100% in hundredths of a percentage point: 60,0% is 6000 (NFR5.4). */
export const FULL_PROPORTION_BASIS_POINTS = 10_000;

export interface ProportionalInput {
  /** Any stable identifier, the last tie-breaker (the database uses the membership id). */
  id: string;
  /**
   * The weight: an income in integer cents, 0 or more (intent 261206, U2, BR3.6: a member whose
   * sources are all adjusted to zero takes part with 0%). The weights add up to at least 1.
   */
  incomeCents: number;
  /**
   * Intent 261206, U1 (BR2.4): when the member gave the consent in the organizer, the tie-break
   * of equal incomes. ISO-8601 instants in one format, compared as text.
   */
  consentAcceptedAt: string;
}

export interface ProportionalShare {
  id: string;
  /** Hundredths of a percentage point; they add up to exactly 10000. */
  proportionBasisPoints: number;
  /** Integer cents; they add up to exactly `totalCents`. */
  shareCents: number;
}

/**
 * The order in which the leftover cents are given (BR2.4): the largest income (the largest
 * proportion) first; on a tie, the earliest consent in the organizer; then the smallest id
 * (the membership id), so the result is always the same. The database (app.month_split,
 * app.freeze_split_on_exit) uses this very order.
 */
function leftoverOrder(a: ProportionalInput, b: ProportionalInput): number {
  if (a.incomeCents !== b.incomeCents) return b.incomeCents - a.incomeCents;
  if (a.consentAcceptedAt !== b.consentAcceptedAt) {
    return a.consentAcceptedAt < b.consentAcceptedAt ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * floor(total × weight ÷ sum) of each weight, then the leftover one by one in `order` (the
 * indexes of the weights). The Divisão passes the order of BR2.4; U4 passes the largest
 * remainders (largestRemainder below).
 */
function distribute(total: bigint, weights: readonly bigint[], order: readonly number[]): bigint[] {
  const sum = weights.reduce((acc, weight) => acc + weight, 0n);
  const parts = weights.map((weight) => (total * weight) / sum);
  let leftover = total - parts.reduce((acc, part) => acc + part, 0n);
  // Each floor of a weight above zero loses less than one unit and a zero weight loses nothing, so
  // the leftover is below the number of weights above zero; `order` puts the largest weights
  // first, so a zero weight never receives a leftover unit (U2, D-01).
  for (const index of order) {
    if (leftover === 0n) break;
    parts[index]! += 1n;
    leftover -= 1n;
  }
  return parts;
}

/**
 * Intent 261206, U5 (BR6.1; NFR3.35): distributes `totalCents` over the weights, floor of each
 * weight's part, then the leftover cents one by one in `order` (indexes of the weights), as
 * private.split_cents_by_shares does in SQL. The parts add up to the total; all weights at zero
 * (or none) give zero parts.
 */
export function distributeInOrder(
  totalCents: number,
  weights: readonly number[],
  order: readonly number[],
): number[] {
  if (!Number.isSafeInteger(totalCents) || totalCents < 0) throw new InvalidMoneyError();
  for (const weight of weights) {
    if (!Number.isSafeInteger(weight) || weight < 0) throw new InvalidMoneyError();
  }
  const big = weights.map((weight) => BigInt(weight));
  if (big.reduce((acc, weight) => acc + weight, 0n) === 0n) return weights.map(() => 0);
  return distribute(BigInt(totalCents), big, order).map((part) => Number(part));
}

/**
 * Intent 261206, U4 (BR3.6): distributes `totalCents` over the weights by the largest remainder,
 * exact in integers. Each part is floor(total × weight ÷ sum); the cents left go one by one to the
 * largest remainders (total × weight mod sum), ties by `tieBreak` over the indexes. The parts add
 * up to the total. All weights at zero (or none) give zero parts; `totalCents` is then lost, and
 * the caller decides what to do with it (BR3.7).
 */
export function largestRemainder(
  totalCents: number,
  weights: readonly number[],
  tieBreak: (a: number, b: number) => number,
): number[] {
  if (!Number.isSafeInteger(totalCents) || totalCents < 0) throw new InvalidMoneyError();
  for (const weight of weights) {
    if (!Number.isSafeInteger(weight) || weight < 0) throw new InvalidMoneyError();
  }
  const big = weights.map((weight) => BigInt(weight));
  const sum = big.reduce((acc, weight) => acc + weight, 0n);
  if (sum === 0n) return weights.map(() => 0);
  const total = BigInt(totalCents);
  const remainders = big.map((weight) => (total * weight) % sum);
  const order = big
    .map((_, index) => index)
    .sort((a, b) => {
      const ra = remainders[a]!;
      const rb = remainders[b]!;
      if (ra !== rb) return ra > rb ? -1 : 1;
      return tieBreak(a, b);
    });
  return distribute(total, big, order).map((part) => Number(part));
}

/**
 * BR2.4, NFR3.2: the proportion and the share of each income in `totalCents`, exact in integers.
 * The share is total × income ÷ sum of incomes, rounded down to the cent with BigInt arithmetic;
 * the leftover cents go one by one from the largest proportion, ties to the earliest consent. The proportions, in hundredths of a percentage point, follow the same rule, so
 * the shares add up to the total and the proportions to 100%. Answers in the input order.
 */
export function splitProportionally(
  totalCents: number,
  incomes: readonly ProportionalInput[],
): ProportionalShare[] {
  if (!Number.isSafeInteger(totalCents) || totalCents < 0) throw new InvalidMoneyError();
  let sum = 0;
  for (const income of incomes) {
    if (!Number.isSafeInteger(income.incomeCents) || income.incomeCents < 0) {
      throw new InvalidMoneyError();
    }
    sum += income.incomeCents;
  }
  if (incomes.length === 0) return [];
  // BR3.6: with every income at zero there is no proportion; the caller waits instead.
  if (sum === 0) throw new InvalidMoneyError();

  const weights = incomes.map((income) => BigInt(income.incomeCents));
  const order = incomes
    .map((income, index) => ({ income, index }))
    .sort((a, b) => leftoverOrder(a.income, b.income))
    .map(({ index }) => index);
  const shares = distribute(BigInt(totalCents), weights, order);
  const proportions = distribute(BigInt(FULL_PROPORTION_BASIS_POINTS), weights, order);
  return incomes.map((income, index) => ({
    id: income.id,
    proportionBasisPoints: Number(proportions[index]),
    shareCents: Number(shares[index]),
  }));
}
