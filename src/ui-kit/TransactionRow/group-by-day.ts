// Groups of the month list by day (BR4.8): "Hoje", "Ontem" and "dd/mm", in the list order.
import { previousCivilDate } from "@/shared-kernel/month-ref";

export interface DayGroup<T> {
  date: string;
  label: string;
  items: T[];
}

export function dayLabel(date: string, today: string): string {
  if (date === today) return "Hoje";
  if (date === previousCivilDate(today)) return "Ontem";
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

export function groupByDay<T extends { occurredOn: string }>(
  items: readonly T[],
  today: string,
): DayGroup<T>[] {
  const groups: DayGroup<T>[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && last.date === item.occurredOn) last.items.push(item);
    else
      groups.push({
        date: item.occurredOn,
        label: dayLabel(item.occurredOn, today),
        items: [item],
      });
  }
  return groups;
}

const MONTH_NAMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

/** "Novembro 2026" for "2026-11". */
export function monthTitle(month: string): string {
  const index = Number(month.slice(5, 7)) - 1;
  return `${MONTH_NAMES[index] ?? ""} ${month.slice(0, 4)}`.trim();
}
