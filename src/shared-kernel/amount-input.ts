// Reading the typed amount into exact cents (BR4.2, AC2.1.3): digits before the comma are
// reais, the comma separates the cents, and a third digit after the comma is ignored
// ("12,345" becomes R$ 12,34). What is stored is what is shown. Only string and integer
// arithmetic: no floating point (NFR5).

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
