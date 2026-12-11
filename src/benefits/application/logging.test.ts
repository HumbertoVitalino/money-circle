import { describe, expect, it } from "vitest";
import { sanitizeLogEntry, writeLog } from "@/platform/log/logger";

// Intent 261206, U7 (NFR7.30 to NFR7.32): every Benefits code reaches the log with its route,
// outcome and duration, and with the ids of the benefit and of the recharge; never the name of a
// benefit, a value (recharge, balance, use) nor an email. A refused "Pago com" is the code
// VALIDATION on the Ledger route, without the benefit's id.
const CORRELATION = "6f1d2c3b-4a59-4e8d-9c7b-1a2b3c4d5e6f";
const BENEFIT = "4a1b2c3d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const RECHARGE = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const ROUTES = [
  "benefits.create",
  "benefits.rename",
  "benefits.archive",
  "benefits.restore",
  "benefits.recharge",
  "benefits.delete_recharge",
  "benefits.recharges",
  "benefits.usage",
];

function capture() {
  const lines: string[] = [];
  return { lines, sink: (line: string) => lines.push(line) };
}

describe("the Benefits lines of the log", () => {
  it("keeps the eight benefits.* routes and refuses anything else under the prefix (NFR7.31)", () => {
    for (const route of ROUTES) expect(sanitizeLogEntry({ route }).route).toBe(route);
    for (const route of ["benefits.VR Ticket", "benefits.800", "benefits."]) {
      expect(sanitizeLogEntry({ route }).route).toBe("unknown");
    }
  });

  it("writes only the route, outcome, duration and ids, never a name, a value or an email (NFR7.30)", () => {
    const { lines, sink } = capture();
    writeLog(
      {
        ts: "2026-12-10T15:00:00.000Z",
        level: "info",
        correlationId: CORRELATION,
        route: "benefits.recharge",
        outcome: "ok",
        durationMs: 42,
        benefitId: BENEFIT,
        rechargeId: RECHARGE,
        name: "VR Ticket",
        amountCents: 80_000,
        balanceCents: -5_000,
        email: "ana@example.com",
      },
      sink,
    );
    expect(JSON.parse(lines[0]!)).toEqual({
      ts: "2026-12-10T15:00:00.000Z",
      level: "info",
      correlationId: CORRELATION,
      route: "benefits.recharge",
      outcome: "ok",
      durationMs: 42,
      benefitId: BENEFIT,
      rechargeId: RECHARGE,
    });
    expect(lines[0]).not.toContain("VR Ticket");
    expect(lines[0]).not.toContain("80000");
  });

  it("drops an id that is not a uuid, and the ids on routes of other modules", () => {
    expect(
      sanitizeLogEntry({ route: "benefits.archive", benefitId: "VR" }).benefitId,
    ).toBeUndefined();
    const ledger = sanitizeLogEntry({
      route: "transaction.record",
      outcome: "VALIDATION",
      benefitId: BENEFIT,
    });
    expect(ledger.benefitId).toBeUndefined();
    expect(ledger.outcome).toBe("VALIDATION");
  });
});
