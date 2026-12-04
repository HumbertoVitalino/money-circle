import { describe, expect, it } from "vitest";
import {
  buildCsv,
  CSV_HEADER,
  csvLine,
  type ExportRow,
  exportFileName,
  formatCsvAmount,
  formatCsvDate,
  quoteCell,
  textCell,
} from "./csv";

// BR19.9, BR19.10, BR19.11, NFR3.25, NFR5.3, NFR7.11, Q4.
function row(overrides: Partial<ExportRow> = {}): ExportRow {
  return {
    occurredOn: "2026-11-30",
    organizerName: "Casa",
    kind: "expense",
    categoryName: "Moradia",
    amountCents: 15_000,
    description: "Aluguel",
    authorLabel: "Ana",
    ...overrides,
  };
}

describe("the file (BR19.10)", () => {
  it("has the byte order mark, the header without income, ';' and '\\r\\n' after every line", () => {
    const file = buildCsv([
      row(),
      row({ kind: "income", amountCents: 123_456, description: null }),
    ]);
    expect(file.startsWith("﻿")).toBe(true);
    expect(file.slice(1).split("\r\n")).toEqual([
      "Data;Organizador;Tipo;Categoria;Valor;Descrição;Quem registrou",
      "30/11/2026;Casa;Saída;Moradia;-150,00;Aluguel;Ana",
      "30/11/2026;Casa;Entrada;Moradia;1234,56;;Ana",
      "",
    ]);
  });

  it("has only the header when there is no transaction", () => {
    expect(buildCsv([])).toBe(
      "﻿Data;Organizador;Tipo;Categoria;Valor;Descrição;Quem registrou\r\n",
    );
  });

  it("never names income in the header (NFR7.11, AC6.1.2)", () => {
    expect(CSV_HEADER).toEqual([
      "Data",
      "Organizador",
      "Tipo",
      "Categoria",
      "Valor",
      "Descrição",
      "Quem registrou",
    ]);
    expect(CSV_HEADER.join(" ").toLowerCase()).not.toMatch(/renda|propor|cota/);
  });

  it("names the file only with the day's date (NFR7.12)", () => {
    expect(exportFileName("2026-12-03")).toBe("orcabeto-lancamentos-2026-12-03.csv");
    expect(() => exportFileName("03/12/2026")).toThrow(RangeError);
  });
});

describe("amounts from integer cents (NFR5.3)", () => {
  it("writes 1 centavo, the largest amount and an expense with a hyphen-minus", () => {
    expect(formatCsvAmount(1, "expense")).toBe("-0,01");
    expect(formatCsvAmount(1, "income")).toBe("0,01");
    expect(formatCsvAmount(999_999_999, "income")).toBe("9999999,99");
    expect(formatCsvAmount(999_999_999, "expense")).toBe("-9999999,99");
    expect(formatCsvAmount(100, "expense")).toBe("-1,00");
  });

  it("refuses a fractional or negative amount", () => {
    expect(() => formatCsvAmount(1.5, "expense")).toThrow(RangeError);
    expect(() => formatCsvAmount(-1, "income")).toThrow(RangeError);
  });

  it("writes the date as dd/mm/aaaa", () => {
    expect(formatCsvDate("2026-01-05")).toBe("05/01/2026");
    expect(() => formatCsvDate("2026-1-5")).toThrow(RangeError);
  });
});

describe("formula guard (BR19.11, NFR3.25, AC6.1.3)", () => {
  const DANGEROUS = ["=", "+", "-", "@", "\t", "\r"];
  const TEXT_COLUMNS = [
    { field: "organizerName", column: 1 },
    { field: "categoryName", column: 3 },
    { field: "description", column: 5 },
    { field: "authorLabel", column: 6 },
  ] as const;

  it("puts an apostrophe before every dangerous first character in every text column", () => {
    for (const start of DANGEROUS) {
      for (const { field, column } of TEXT_COLUMNS) {
        const line = csvLine(row({ [field]: `${start}SOMA(1)` }));
        const cell = parseCells(line)[column]!;
        expect(cell, `${JSON.stringify(start)} in ${field}`).toBe(`'${start}SOMA(1)`);
      }
    }
  });

  it("never touches the amount of an expense, which starts with '-'", () => {
    const cells = parseCells(csvLine(row({ amountCents: 15_000, description: "=SOMA(1)" })));
    expect(cells[4]).toBe("-150,00");
    expect(cells[5]).toBe("'=SOMA(1)");
  });

  it("leaves ordinary text and inner signs alone", () => {
    expect(textCell("Mercado do mês")).toBe("Mercado do mês");
    expect(textCell("Ana-Maria")).toBe("Ana-Maria");
    expect(textCell("")).toBe("");
  });
});

describe("quotes (BR19.10)", () => {
  it("quotes cells with ';', quotes or line breaks and doubles the inner quotes", () => {
    expect(quoteCell('Pizza; "grande"')).toBe('"Pizza; ""grande"""');
    expect(quoteCell("linha 1\nlinha 2")).toBe('"linha 1\nlinha 2"');
    expect(textCell("\rabc")).toBe('"\'\rabc"');
    const line = csvLine(row({ description: 'Pizza; "grande"' }));
    expect(line).toBe('30/11/2026;Casa;Saída;Moradia;-150,00;"Pizza; ""grande""";Ana');
    expect(parseCells(line)[5]).toBe('Pizza; "grande"');
  });
});

/** A small reader of one CSV line, as a spreadsheet would read it (test-only). */
function parseCells(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]!;
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else current += char;
    } else if (char === '"') quoted = true;
    else if (char === ";") {
      cells.push(current);
      current = "";
    } else current += char;
  }
  cells.push(current);
  return cells;
}
