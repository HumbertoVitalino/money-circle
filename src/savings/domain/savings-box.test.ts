import { describe, expect, it } from "vitest";
import type { SavingsBoxV1 } from "@/savings/contracts/savings-port.v1";
import {
  canArchive,
  canRestore,
  MAX_SAVINGS_CENTS,
  nameIsTaken,
  requireActive,
  splitByArchive,
  validateBoxName,
  validateBoxValue,
} from "./savings-box";

// Intent 261206, U6: the rules of a box (BR1.1, BR1.2, BR1.7, BR1.8).
const box = (over: Partial<SavingsBoxV1> = {}): SavingsBoxV1 => ({
  boxId: "b1",
  name: "Reserva",
  currentValueCents: 0,
  archived: false,
  ...over,
});

describe("savings box", () => {
  it("trims the name and accepts 1 to 40 characters (BR1.1)", () => {
    expect(validateBoxName("  Reserva ")).toEqual({ ok: true, value: "Reserva" });
    expect(validateBoxName("é".repeat(40))).toMatchObject({ ok: true });
  });

  it("refuses an empty, a too long or a non-text name with name.invalid", () => {
    for (const raw of ["", "   ", "x".repeat(41), 42, null]) {
      expect(validateBoxName(raw)).toEqual({
        ok: false,
        error: {
          code: "VALIDATION",
          reason: "name.invalid",
          fields: [{ field: "name", reason: "name.invalid" }],
        },
      });
    }
  });

  it("accepts a value from 0 to R$ 99.999.999,99 in integer cents only (BR1.2, BR1.7)", () => {
    expect(validateBoxValue(0)).toEqual({ ok: true, value: 0 });
    expect(validateBoxValue(MAX_SAVINGS_CENTS)).toEqual({ ok: true, value: 9_999_999_999 });
    for (const raw of [-1, 10.5, MAX_SAVINGS_CENTS + 1, Number.NaN, "100"]) {
      expect(validateBoxValue(raw)).toMatchObject({ error: { reason: "value.invalid" } });
    }
  });

  it("a name is taken only by another box not archived, ignoring the case (BR1.1)", () => {
    const boxes = [box(), box({ boxId: "b2", name: "Viagem", archived: true })];
    expect(nameIsTaken("RESERVA", boxes)).toBe(true);
    expect(nameIsTaken("reserva", boxes, "b1")).toBe(false);
    expect(nameIsTaken("viagem", boxes)).toBe(false);
  });

  it("archives only at zero (BR1.8) and refuses changes on an archived box (BR1.7)", () => {
    expect(canArchive(box())).toEqual({ ok: true, value: undefined });
    expect(canArchive(box({ currentValueCents: 1 }))).toEqual({
      ok: false,
      error: { code: "CONFLICT", reason: "box.notEmpty" },
    });
    expect(requireActive(box({ archived: true }))).toMatchObject({
      error: { code: "CONFLICT", reason: "box.archived" },
    });
    expect(requireActive(box())).toMatchObject({ ok: true });
  });

  it("restores only when the name does not repeat a box not archived (BR1.8, Q5)", () => {
    const archived = box({ boxId: "b2", archived: true });
    expect(canRestore(archived, [box(), archived])).toEqual({
      ok: false,
      error: { code: "CONFLICT", reason: "name.taken" },
    });
    expect(canRestore(archived, [archived])).toEqual({ ok: true, value: undefined });
  });

  it("splits the boxes not archived from the archived ones, each by name (F1, Q5)", () => {
    const result = splitByArchive([
      box({ boxId: "b3", name: "viagem" }),
      box({ boxId: "b1", name: "Água" }),
      box({ boxId: "b2", name: "Carro", archived: true }),
    ]);
    expect(result.active.map((b) => b.name)).toEqual(["Água", "viagem"]);
    expect(result.archived.map((b) => b.name)).toEqual(["Carro"]);
  });
});
