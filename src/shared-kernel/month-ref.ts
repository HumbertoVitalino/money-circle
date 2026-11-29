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

/** The civil date one day before (for "Ontem"). */
export function previousCivilDate(date: CivilDate): CivilDate {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  const utc = new Date(Date.UTC(year, month - 1, day - 1));
  return utc.toISOString().slice(0, 10);
}
