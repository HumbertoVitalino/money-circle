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

/** Sums cents exactly; throws when the total leaves the safe integer range. */
export function sumMoney(values: readonly Money[]): Money {
  return values.reduce((total, value) => total.add(value), Money.zero());
}
