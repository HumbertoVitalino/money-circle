// Texts of the person's balance (intent 261206, U4; BR4.3, BR4.4, BR1.3, BR3.3). Formatted from
// integer cents by formatBRL (NFR5); a negative amount is written with the minus sign and the word
// "negativo", never only a color (BR4.4). The "parcial" lines name the organizer and the month, up
// to three, then "e mais N" (BR4.3).
import { formatBRL } from "@/shared-kernel/format-brl";

const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

/** "2026-12" → "dezembro de 2026". */
export function monthWithYear(month: string): string {
  return `${MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? ""} de ${month.slice(0, 4)}`;
}

/** "2026-12" → "dezembro". */
export function monthWord(month: string): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? "";
}

/** BR4.4: "−R$ 350,00 (negativo)", or "R$ 350,00". */
export function signedAmount(cents: number): string {
  return cents < 0 ? `−${formatBRL(-cents)} (negativo)` : formatBRL(cents);
}

/** What the screen reader hears for an amount that may be negative (BR4.4). */
export function spokenSignedAmount(cents: number): string {
  return cents < 0 ? `menos ${formatBRL(-cents)}, negativo` : formatBRL(cents);
}

/** BR1.3: "Seu saldo começa em dezembro de 2026." */
export function startsInText(startMonth: string): string {
  return `Seu saldo começa em ${monthWithYear(startMonth)}.`;
}

export interface PartialLine {
  organizerId: string;
  month: string;
  reason: "split-waiting" | "left-unsettled" | "earlier-month-partial";
}

/** An organizer she left is never named: she no longer reads it (BR3.3). */
const LEFT_ORGANIZER = "um organizador que você deixou";

/** BR4.3: the line of one reason, with the organizer's name when she still reads it. */
export function partialText(line: PartialLine, organizerName: string | null): string {
  const named = organizerName ?? LEFT_ORGANIZER;
  const month = monthWord(line.month);
  switch (line.reason) {
    case "split-waiting":
      return `A Divisão de ${named} espera a renda ou o consentimento de um membro em ${month}. Sua cota nos gastos divididos ainda não entrou.`;
    case "left-unsettled":
      return `A Divisão de ${named} de ${month} não fechou antes da sua saída. Sua cota nos gastos divididos desse mês não entrou.`;
    case "earlier-month-partial":
      return `O saldo anterior ainda não conta a sua cota de ${month} em ${named}.`;
  }
}

/** BR4.3: up to three lines, then "e mais N". */
export function partialLines(
  lines: readonly PartialLine[],
  organizerNames: Readonly<Record<string, string>>,
): { shown: string[]; more: number } {
  const texts = lines.map((line) => partialText(line, organizerNames[line.organizerId] ?? null));
  return { shown: texts.slice(0, 3), more: Math.max(0, texts.length - 3) };
}
