import { describe, expect, it } from "vitest";
import { errorTypeOf, sanitizeLogEntry, writeLog } from "./logger";

const CORRELATION = "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";

function capture() {
  const lines: string[] = [];
  return { lines, sink: (line: string) => void lines.push(line) };
}

describe("structured log (NFR13.1, BR5.2)", () => {
  it("writes one JSON line with the closed list of fields", () => {
    const { lines, sink } = capture();
    writeLog(
      {
        ts: "2026-11-28T15:00:00.000Z",
        level: "info",
        correlationId: CORRELATION,
        route: "action:recordTransaction",
        outcome: "ok",
        durationMs: 212.4,
      },
      sink,
    );
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]!)).toEqual({
      ts: "2026-11-28T15:00:00.000Z",
      level: "info",
      correlationId: CORRELATION,
      route: "action:recordTransaction",
      outcome: "ok",
      durationMs: 212,
    });
  });

  it("drops personal and financial data even when a caller forces it", () => {
    const { lines, sink } = capture();
    writeLog(
      {
        ts: "2026-11-28T15:00:00.000Z",
        level: "error",
        correlationId: CORRELATION,
        route: "action:signIn",
        outcome: "unexpected",
        errorType: "TypeError",
        durationMs: 5,
        email: "ana@exemplo.com",
        displayName: "Ana Souza",
        amountCents: 5000,
        description: "Mercado do mês",
        token: "eyJhbGciOi",
        password: "senha123",
        message: "Failed for ana@exemplo.com",
        stack: "at secret()",
      },
      sink,
    );
    const line = lines[0]!;
    for (const secret of [
      "ana@exemplo.com",
      "Ana Souza",
      "5000",
      "Mercado",
      "eyJhbGciOi",
      "senha123",
      "secret()",
    ]) {
      expect(line).not.toContain(secret);
    }
    expect(Object.keys(JSON.parse(line)).sort()).toEqual(
      ["correlationId", "durationMs", "errorType", "level", "outcome", "route", "ts"].sort(),
    );
  });

  it("replaces unsafe values of allowed fields", () => {
    const entry = sanitizeLogEntry({
      ts: "not a date",
      level: "debug",
      correlationId: "ana@exemplo.com",
      route: "/inicio?email=ana@exemplo.com",
      outcome: "Saldo de R$ 50,00",
      errorType: "Erro com ana@exemplo.com",
      durationMs: Number.NaN,
    });
    expect(entry).toMatchObject({
      level: "info",
      correlationId: "unknown",
      route: "unknown",
      outcome: "unexpected",
      errorType: "Error",
      durationMs: 0,
    });
    expect(JSON.stringify(entry)).not.toContain("ana@exemplo.com");
    expect(Date.parse(entry.ts)).not.toBeNaN();
  });

  it("keeps the category action codes and no other dotted route (NFR13.7)", () => {
    for (const route of [
      "category.create",
      "category.rename",
      "category.archive",
      "category.restore",
      "category.order",
      "category.usage_unavailable",
    ]) {
      expect(sanitizeLogEntry({ route }).route).toBe(route);
    }
    for (const route of ["category.Pet", "category.ana@exemplo.com", "person.ana"]) {
      expect(sanitizeLogEntry({ route }).route).toBe("unknown");
    }
  });

  it("never throws when the sink fails", () => {
    expect(() =>
      writeLog({ route: "api:saude" }, () => {
        throw new Error("stdout closed");
      }),
    ).not.toThrow();
  });

  it("keeps only the class name of an error, never its message", () => {
    class DatabaseUnavailableError extends Error {
      override name = "DatabaseUnavailableError";
    }
    expect(errorTypeOf(new DatabaseUnavailableError("host ana@exemplo.com"))).toBe(
      "DatabaseUnavailableError",
    );
    expect(errorTypeOf(new TypeError("x"))).toBe("TypeError");
    expect(errorTypeOf("text")).toBe("NonError");
    expect(errorTypeOf(Object.assign(new Error("x"), { name: "ana@exemplo.com" }))).toBe("Error");
  });
});
