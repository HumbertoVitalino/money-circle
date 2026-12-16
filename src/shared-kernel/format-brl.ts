// Formatting of amounts as "R$ 1.234,56" (FR10.1), from integer cents. The cents are turned
// into an exact decimal string, so no floating point value is ever involved (NFR5).

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function toDecimalString(cents: number): string {
  if (!Number.isSafeInteger(cents)) throw new RangeError("Amounts are integer cents");
  const negative = cents < 0;
  const digits = String(Math.abs(cents)).padStart(3, "0");
  const reais = digits.slice(0, -2);
  const centavos = digits.slice(-2);
  return `${negative ? "-" : ""}${reais}.${centavos}`;
}

/** "R$ 1.234,56" (with the no-break space Intl uses after the symbol). */
export function formatBRL(cents: number): string {
  return brl.format(toDecimalString(cents) as Intl.StringNumericLiteral);
}

/**
 * Amount with an explicit sign, as in the transaction list: "− R$ 50,00" for an expense
 * (U+2212 minus sign) and "+ R$ 50,00" for an income (TransactionRow).
 */
export function formatSignedBRL(cents: number, kind: "expense" | "income"): string {
  const sign = kind === "expense" ? "−" : "+";
  return `${sign} ${formatBRL(Math.abs(cents))}`;
}
