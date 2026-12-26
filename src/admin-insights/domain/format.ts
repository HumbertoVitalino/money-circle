// AdminInsights domain (intent 261213-pre-release-admin, NFR4): how the panel writes its numbers in
// pt-BR: counts as "1.234", rates with one decimal ("0,5%"), days as "dd/mm/aaaa" and instants in
// the Brasília time. Pure functions.

const COUNT = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0, useGrouping: "always" });

const INSTANT = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** A count as "1.234". */
export function formatCount(value: number): string {
  return COUNT.format(value);
}

/** Tenths of a percent (errorRatePerMille) as "0,5%"; null (no request) as "—". */
export function formatPerMille(perMille: number | null): string {
  if (perMille === null) return "—";
  return `${formatCount(Math.floor(perMille / 10))},${perMille % 10}%`;
}

/** A Brasília day "YYYY-MM-DD" as "dd/mm/aaaa". */
export function formatDay(day: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return day;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/** An instant in the Brasília time, as "dd/mm/aaaa às HH:mm". */
export function formatInstant(instant: Date): string {
  const parts = Object.fromEntries(
    INSTANT.formatToParts(instant).map((part) => [part.type, part.value]),
  );
  return `${parts.day}/${parts.month}/${parts.year} às ${parts.hour}:${parts.minute}`;
}

/** A duration in milliseconds as "312 ms"; null as "sem registros". */
export function formatMs(value: number | null): string {
  return value === null ? "sem registros" : `${formatCount(value)} ms`;
}
