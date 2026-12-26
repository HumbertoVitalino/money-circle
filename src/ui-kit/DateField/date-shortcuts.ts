// Intent 261215 (FR3.2, FR3.3, FR4.3): the pure rules of the shared date field. Dates are ISO
// civil dates (`yyyy-mm-dd`), the format every screen already saves (FR4.4); the arithmetic is
// the UTC calendar's, so the day never moves with the time zone of the phone.

export interface DateShortcut {
  /** The text of the button: "Hoje" or "Ontem". */
  label: "Hoje" | "Ontem";
  /** The ISO date the button picks. */
  value: string;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar date written `yyyy-mm-dd` ("2026-02-30" is not). */
export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [, year, month, day] = match;
  // setUTCFullYear, unlike Date.UTC, keeps the years 0 to 99 as they are.
  const date = new Date(0);
  date.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
  return date.toISOString().slice(0, 10) === value;
}

function toUtcDate(iso: string): Date {
  if (!isIsoDate(iso)) throw new RangeError(`Not an ISO date: ${iso}`);
  return new Date(`${iso}T00:00:00.000Z`);
}

/** The ISO date `days` calendar days after `iso` (before it when negative). */
export function shiftIsoDate(iso: string, days: number): string {
  if (!Number.isInteger(days)) throw new RangeError("Days are whole numbers");
  const date = toUtcDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** True when `iso` is inside the limits; a missing limit does not limit. */
export function isWithin(iso: string, min?: string, max?: string): boolean {
  // ISO dates of the same length compare in calendar order as text.
  if (min && iso < min) return false;
  if (max && iso > max) return false;
  return true;
}

/** "Hoje" and "Ontem", each one only when its date fits the limits of the field (FR4.3). */
export function shortcutsFor(today: string, min?: string, max?: string): DateShortcut[] {
  const candidates: DateShortcut[] = [
    { label: "Hoje", value: today },
    { label: "Ontem", value: shiftIsoDate(today, -1) },
  ];
  return candidates.filter((shortcut) => isWithin(shortcut.value, min, max));
}

const LONG_DATE = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const LONG_DATE_WITH_YEAR = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * The written date shown beside the field: "seg., 14 de dez." (FR3.3). With `today`, a date of
 * another year also shows the year ("dom., 14 de dez. de 2025"), so an old date is never mistaken.
 */
export function longDateLabel(iso: string, today?: string): string {
  const date = toUtcDate(iso);
  const otherYear = today !== undefined && today.slice(0, 4) !== iso.slice(0, 4);
  return (otherYear ? LONG_DATE_WITH_YEAR : LONG_DATE).format(date);
}
