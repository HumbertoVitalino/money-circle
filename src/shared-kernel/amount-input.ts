// Reading the typed amount into exact cents (BR4.2, AC2.1.3): digits before the comma are
// reais, the comma separates the cents, and a third digit after the comma is ignored
// ("12,345" becomes R$ 12,34). What is stored is what is shown. Only string and integer
// arithmetic: no floating point (NFR5). Intent 261215 (FR5): the amount field now reads its text
// with `amountFromDigits`, the digits entering from the right into the cents, as in banking apps;
// `parseAmountInput` and `normalizeAmountInput` stay for the other readers of typed amounts.

/** More reais digits than this are dropped (well above the R$ 9.999.999,99 maximum). */
export const MAX_REAIS_DIGITS = 10;

interface AmountParts {
  reais: string; // digits without leading zeros ("" for none)
  centavos: string; // 0 to 2 digits
  hasComma: boolean;
}

function splitAmount(raw: string): AmountParts {
  const cleaned = raw.replace(/[^\d,]/g, "");
  const commaAt = cleaned.indexOf(",");
  const hasComma = commaAt >= 0;
  const reaisRaw = hasComma ? cleaned.slice(0, commaAt) : cleaned;
  const centavosRaw = hasComma ? cleaned.slice(commaAt + 1).replace(/,/g, "") : "";
  const reais = reaisRaw.replace(/^0+(?=\d)/, "").slice(0, MAX_REAIS_DIGITS);
  return { reais, centavos: centavosRaw.slice(0, 2), hasComma };
}

function withThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** The text the amount field shows while the person types: "1.234,5", never three decimals. */
export function normalizeAmountInput(raw: string): string {
  const { reais, centavos, hasComma } = splitAmount(raw);
  if (!hasComma) return reais === "" ? "" : withThousands(reais);
  return `${withThousands(reais === "" ? "0" : reais)},${centavos}`;
}

/** The field's text for integer cents: 600000 → "6.000,00", 5 → "0,05" (integer arithmetic). */
export function formatAmountInput(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0) throw new RangeError("Amounts are integer cents");
  const centavos = cents % 100;
  return normalizeAmountInput(`${(cents - centavos) / 100},${String(centavos).padStart(2, "0")}`);
}

/** Integer cents of the typed amount: "50" → 5000, "12,345" → 1234, "" → 0. */
export function parseAmountInput(raw: string): number {
  const { reais, centavos } = splitAmount(raw);
  const reaisValue = reais === "" ? 0 : Number.parseInt(reais, 10);
  const centavosValue = centavos === "" ? 0 : Number.parseInt(centavos.padEnd(2, "0"), 10);
  return reaisValue * 100 + centavosValue;
}

/** At most this many digits are kept by `amountFromDigits`: R$ 9.999.999,99. */
export const MAX_AMOUNT_DIGITS = 9;

/**
 * Intent 261215 (FR5.2, FR5.3, FR5.6, NFR1): the amount field as in banking apps. Every digit
 * of the text enters from the right, into the cents: "1" → "0,01", "12" → "0,12", "1250" →
 * "12,50"; removing the last digit of "12,50" gives "1,25". Anything that is not a digit is
 * dropped (a pasted "R$ 12,50" is 12,50), leading zeros are dropped, digits past the ninth are
 * ignored, and no digit at all is the empty field. Integer and string arithmetic only.
 */
export function amountFromDigits(raw: string): { text: string; cents: number } {
  const digits = raw.replace(/\D/g, "").replace(/^0+/, "").slice(0, MAX_AMOUNT_DIGITS);
  if (digits === "") return { text: "", cents: 0 };
  const cents = Number.parseInt(digits, 10);
  return { text: formatAmountInput(cents), cents };
}
