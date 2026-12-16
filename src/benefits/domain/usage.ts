// Benefits domain, intent 261206 U7: the month's use of a benefit as the screen shows it (BR1.7).
// The rows come grouped by organizer and category from app.my_benefit_usage; the organizers she
// left come as one row without names, shown as "Organizador que você deixou". Pure functions.
import type { BenefitUsageRowV1 } from "@/benefits/contracts/benefits-port.v1";
import { sumCents } from "@/shared-kernel/money";

export const LEFT_ORGANIZER_LABEL = "Organizador que você deixou";

export interface UsageLine {
  key: string;
  organizerName: string;
  categoryName: string | null;
  totalCents: number;
  count: number;
}

export interface UsageView {
  lines: UsageLine[];
  totalCents: number;
  count: number;
}

/**
 * BR1.7: one line per organizer and category, the largest first; the row of the organizers she left
 * last, without category. A name the reader no longer finds keeps the line, never invents one.
 */
export function usageView(
  rows: BenefitUsageRowV1[],
  names: { organizer: (id: string) => string | null; category: (id: string) => string | null },
): UsageView {
  const lines = rows.map((row): UsageLine => {
    if (row.organizerId === null) {
      return {
        key: "left",
        organizerName: LEFT_ORGANIZER_LABEL,
        categoryName: null,
        totalCents: row.totalCents,
        count: row.count,
      };
    }
    return {
      key: `${row.organizerId}:${row.categoryId ?? ""}`,
      organizerName: names.organizer(row.organizerId) ?? LEFT_ORGANIZER_LABEL,
      categoryName: row.categoryId ? names.category(row.categoryId) : null,
      totalCents: row.totalCents,
      count: row.count,
    };
  });
  lines.sort(
    (a, b) => Number(a.key === "left") - Number(b.key === "left") || b.totalCents - a.totalCents,
  );
  const total = sumCents(lines.map((line) => line.totalCents));
  if (!total.ok) throw new RangeError("benefit usage outside the safe integer range");
  return {
    lines,
    totalCents: total.cents,
    count: lines.reduce((sum, line) => sum + line.count, 0),
  };
}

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
];

/**
 * R14: "Os gastos pagos com VR em dezembro aparecem aqui.", under "Nada por aqui ainda." (intent
 * 261214, U4, FR7.2).
 */
export function emptyUsageText(kindLabel: string, month: string): string {
  const name = MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? month;
  return `Os gastos pagos com ${kindLabel} em ${name} aparecem aqui.`;
}
