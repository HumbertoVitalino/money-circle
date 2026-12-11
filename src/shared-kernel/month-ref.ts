// MonthRef and civil dates in the America/Sao_Paulo time zone (FR7.6, BR4.4).
// 23h30 of 30/11 in Brasília is still November, even though it is already December in UTC.

export const APP_TIME_ZONE = "America/Sao_Paulo";

/** "YYYY-MM" in America/Sao_Paulo. */
export type MonthRef = string;

/** "YYYY-MM-DD" (a civil date, no time zone). */
export type CivilDate = string;

const civilDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const MONTH_REF = /^(\d{4})-(0[1-9]|1[0-2])$/;
const CIVIL_DATE = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** The civil date of an instant in Brasília. */
export function civilDateInSaoPaulo(instant: Date): CivilDate {
  const parts = civilDateFormatter.formatToParts(instant);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** The month of an instant in Brasília. */
export function monthOf(instant: Date): MonthRef {
  return civilDateInSaoPaulo(instant).slice(0, 7);
}

/** The month of a civil date. */
export function monthOfDate(date: CivilDate): MonthRef {
  return date.slice(0, 7);
}

export function isMonthRef(value: unknown): value is MonthRef {
  return typeof value === "string" && MONTH_REF.test(value);
}

export function isCivilDate(value: unknown): value is CivilDate {
  return typeof value === "string" && CIVIL_DATE.test(value);
}

/** First day of the month and first day of the next month: occurredOn in [from, to). */
export function monthBounds(month: MonthRef): { fromDate: CivilDate; toDate: CivilDate } {
  const match = MONTH_REF.exec(month);
  if (!match) throw new RangeError("Invalid MonthRef");
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  const nextYear = monthNumber === 12 ? year + 1 : year;
  const nextMonth = monthNumber === 12 ? 1 : monthNumber + 1;
  return {
    fromDate: `${month}-01`,
    toDate: `${String(nextYear).padStart(4, "0")}-${String(nextMonth).padStart(2, "0")}-01`,
  };
}

function parseMonth(month: MonthRef): { year: number; monthNumber: number } {
  const match = MONTH_REF.exec(month);
  if (!match) throw new RangeError("Invalid MonthRef");
  return { year: Number(match[1]), monthNumber: Number(match[2]) };
}

function formatMonth(index: number): MonthRef {
  const year = Math.floor(index / 12);
  const monthNumber = (index % 12) + 1;
  return `${String(year).padStart(4, "0")}-${String(monthNumber).padStart(2, "0")}`;
}

function monthIndex(month: MonthRef): number {
  const { year, monthNumber } = parseMonth(month);
  return year * 12 + monthNumber - 1;
}

/** The last day of a month: 28, 29, 30 or 31. */
export function lastDayOfMonth(month: MonthRef): number {
  const { year, monthNumber } = parseMonth(month);
  return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
}

/** BR15.2, BR17.2: the day in the month, or the month's last day when the month is shorter. */
export function effectiveDay(month: MonthRef, day: number): number {
  if (!Number.isInteger(day) || day < 1 || day > 31) throw new RangeError("Invalid day");
  return Math.min(day, lastDayOfMonth(month));
}

/** The civil date of `day` in `month`, on the last day of shorter months (BR15.2). */
export function dateInMonth(month: MonthRef, day: number): CivilDate {
  return `${month}-${String(effectiveDay(month, day)).padStart(2, "0")}`;
}

/** The month `count` months after `month` (before, when negative). */
export function addMonths(month: MonthRef, count: number): MonthRef {
  if (!Number.isInteger(count)) throw new RangeError("Invalid month count");
  return formatMonth(monthIndex(month) + count);
}

/** How many months from `from` to `to`: 0 for the same month, negative when `to` is before. */
export function monthDistance(from: MonthRef, to: MonthRef): number {
  return monthIndex(to) - monthIndex(from);
}

/** The months from `from` to `to`, both included; empty when `to` is before `from`. */
export function monthRange(from: MonthRef, to: MonthRef): MonthRef[] {
  const start = monthIndex(from);
  const length = monthIndex(to) - start + 1;
  return Array.from({ length: Math.max(0, length) }, (_, offset) => formatMonth(start + offset));
}

/** The day of a civil date (1 to 31). */
export function dayOfDate(date: CivilDate): number {
  return Number(date.slice(8, 10));
}

/** The civil date one day before (for "Ontem"). */
export function previousCivilDate(date: CivilDate): CivilDate {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  const utc = new Date(Date.UTC(year, month - 1, day - 1));
  return utc.toISOString().slice(0, 10);
}
