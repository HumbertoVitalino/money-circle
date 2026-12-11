// MonthlyOverview domain: the CSV of "Exportar meus dados" in the format of Excel in Portuguese
// (BR19.10, Q4) with the formula guard of BR19.11 (NFR3.25). UTF-8 with a byte order mark, ";"
// between columns, "\r\n" at the end of every line, dates as dd/mm/aaaa and amounts in reais with
// a decimal comma, written from integer cents (NFR5.3). No income column or value exists (BR19.9).
// Intent 261206, U1 (BR4.1): organizers hold only expenses, so every row is a "Saída" with a
// negative amount; the "Tipo" column stays, so the layout of the file does not change.

/** BR19.10: the header, a tested constant with no income column (NFR7.11). */
export const CSV_HEADER = [
  "Data",
  "Organizador",
  "Tipo",
  "Categoria",
  "Valor",
  "Descrição",
  "Quem registrou",
] as const;

export const CSV_BOM = "﻿";
const SEPARATOR = ";";
const LINE_END = "\r\n";

/** One line of the file: one expense of an organizer of the person (ExportRow). */
export interface ExportRow {
  occurredOn: string; // "YYYY-MM-DD"
  organizerName: string;
  categoryName: string;
  amountCents: number; // integer cents, > 0
  description: string | null;
  authorLabel: string; // display name or "ex-membro"
}

const FORMULA_START = new Set(["=", "+", "-", "@", "\t", "\r"]);
const NEEDS_QUOTES = /[;"\r\n]/;
const CIVIL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "2026-11-30" → "30/11/2026". */
export function formatCsvDate(date: string): string {
  const match = CIVIL_DATE.exec(date);
  if (!match) throw new RangeError("Invalid civil date");
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/**
 * BR19.10: reais with a decimal comma and no thousands separator, from integer cents of an
 * expense: 15000 → "-150,00". Never a fractional Number.
 */
export function formatCsvAmount(amountCents: number): string {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
    throw new RangeError("Amounts are non-negative integer cents");
  }
  const digits = String(amountCents).padStart(3, "0");
  const reais = digits.slice(0, -2);
  const centavos = digits.slice(-2);
  return `${amountCents > 0 ? "-" : ""}${reais},${centavos}`;
}

/** Quotes a cell that holds ";", a quote or a line break, doubling the inner quotes. */
export function quoteCell(value: string): string {
  return NEEDS_QUOTES.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/**
 * BR19.11: free text that starts like a formula ("=", "+", "-", "@", tab or carriage return)
 * gets an apostrophe in front, so the spreadsheet shows it as text; then it is quoted if needed.
 */
export function textCell(value: string): string {
  const guarded = FORMULA_START.has(value.charAt(0)) ? `'${value}` : value;
  return quoteCell(guarded);
}

/** The "Tipo" of every row: organizers hold only expenses (BR4.1). */
export const EXPENSE_LABEL = "Saída";

/** One line, without its line end. The amount column is written by the system: no apostrophe. */
export function csvLine(row: ExportRow): string {
  return [
    formatCsvDate(row.occurredOn),
    textCell(row.organizerName),
    EXPENSE_LABEL,
    textCell(row.categoryName),
    formatCsvAmount(row.amountCents),
    textCell(row.description ?? ""),
    textCell(row.authorLabel),
  ].join(SEPARATOR);
}

export function csvHeaderLine(): string {
  return CSV_HEADER.map(quoteCell).join(SEPARATOR);
}

/** The start of the file before any row: the byte order mark and the header line. */
export function csvStart(): string {
  return CSV_BOM + csvHeaderLine() + LINE_END;
}

/** The lines of `rows`, each ending in "\r\n" (the export appends them window by window). */
export function csvLines(rows: readonly ExportRow[]): string {
  return rows.map((row) => csvLine(row) + LINE_END).join("");
}

/** The whole file: the byte order mark, the header and one line per row. */
export function buildCsv(rows: readonly ExportRow[]): string {
  return csvStart() + csvLines(rows);
}

/** F5: "orcabeto-lancamentos-AAAA-MM-DD.csv", only the day's date (NFR7.12). */
export function exportFileName(today: string): string {
  if (!CIVIL_DATE.test(today)) throw new RangeError("Invalid civil date");
  return `orcabeto-lancamentos-${today}.csv`;
}
