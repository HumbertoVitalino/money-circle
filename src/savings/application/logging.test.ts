import { describe, expect, it } from "vitest";
import { sanitizeLogEntry, writeLog } from "@/platform/log/logger";

// Intent 261206, U6 (NFR7.27, NFR7.28): every Savings code reaches the log with its route, outcome
// and duration, and with the ids of the box and of the movement; never the name of a box, a value
// (investment, redemption, value of a box, balance, wealth) nor an email.
const CORRELATION = "6f1d2c3b-4a59-4e8d-9c7b-1a2b3c4d5e6f";
const BOX = "4a1b2c3d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const MOVEMENT = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const ROUTES = [
  "savings.create",
  "savings.rename",
  "savings.update_value",
  "savings.archive",
  "savings.restore",
  "savings.invest",
  "savings.redeem",
  "savings.delete_movement",
  "savings.list",
  "savings.movements",
];

function capture() {
  const lines: string[] = [];
  return { lines, sink: (line: string) => lines.push(line) };
}

describe("the Savings lines of the log", () => {
  it("keeps the ten savings.* routes and refuses anything else under the prefix (NFR7.28)", () => {
    for (const route of ROUTES) expect(sanitizeLogEntry({ route }).route).toBe(route);
    for (const route of ["savings.Reserva", "savings.1000", "savings."]) {
      expect(sanitizeLogEntry({ route }).route).toBe("unknown");
    }
  });

  it("writes only the route, outcome, duration and ids, never a name, a value or an email (NFR7.27)", () => {
    const { lines, sink } = capture();
    writeLog(
      {
        ts: "2026-12-10T15:00:00.000Z",
        level: "info",
        correlationId: CORRELATION,
        route: "savings.redeem",
        outcome: "VALIDATION",
        durationMs: 42,
        boxId: BOX,
        movementId: MOVEMENT,
        name: "Reserva de emergência",
        boxName: "Reserva de emergência",
        amountCents: 70_000,
        currentValueCents: 60_000,
        closingCents: 1_268_000,
        totalCents: 2_068_000,
        email: "ana@example.com",
        message: "A caixinha tem R$ 600,00.",
      },
      sink,
    );
    expect(JSON.parse(lines[0]!)).toEqual({
      ts: "2026-12-10T15:00:00.000Z",
      level: "info",
      correlationId: CORRELATION,
      route: "savings.redeem",
      outcome: "VALIDATION",
      durationMs: 42,
      boxId: BOX,
      movementId: MOVEMENT,
    });
    expect(lines[0]).not.toMatch(/Reserva|ana@|600|70000|60000|1268000|2068000/);
  });

  it("an unexpected failure carries its type, never the message of the database (NFR7.28)", () => {
    const entry = sanitizeLogEntry({
      route: "savings.invest",
      outcome: "unexpected",
      errorType: "SavingsWriteFailed",
      error: "redeem.aboveValue: 60000",
    });
    expect(entry).toMatchObject({ outcome: "unexpected", errorType: "SavingsWriteFailed" });
    expect(JSON.stringify(entry)).not.toContain("60000");
  });

  it("drops the ids with the wrong shape or on another code", () => {
    expect(sanitizeLogEntry({ route: "savings.create", boxId: "Reserva" }).boxId).toBeUndefined();
    expect(
      sanitizeLogEntry({ route: "savings.delete_movement", movementId: "1000" }).movementId,
    ).toBeUndefined();
    expect(sanitizeLogEntry({ route: "card.create", boxId: BOX }).boxId).toBeUndefined();
    expect(
      sanitizeLogEntry({ route: "balance.overflow", movementId: MOVEMENT }).movementId,
    ).toBeUndefined();
  });
});
