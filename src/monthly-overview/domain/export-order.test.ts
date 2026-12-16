import { describe, expect, it } from "vitest";
import { compareForExport, orderForExport } from "./export-order";

// BR19.8 and plan adjustment 2: by date, then the organizer's name in Portuguese order, then its
// id, keeping the Ledger's order (recording time) inside each organizer and date.
function row(occurredOn: string, organizerName: string, organizerId: string, tag: string) {
  return { occurredOn, organizerName, organizerId, tag };
}

describe("orderForExport", () => {
  it("orders by date, then by organizer name, keeping the Ledger order inside each organizer", () => {
    // As the Ledger answers: by organizer, date and recording time.
    const ledger = [
      row("2026-11-02", "Pessoal", "o-2", "p1"),
      row("2026-11-02", "Pessoal", "o-2", "p2"),
      row("2026-11-01", "Pessoal", "o-2", "p0"),
      row("2026-11-02", "Casa", "o-9", "c1"),
      row("2026-11-02", "Casa", "o-9", "c2"),
    ];
    expect(orderForExport(ledger).map((r) => r.tag)).toEqual(["p0", "c1", "c2", "p1", "p2"]);
  });

  it("uses the Portuguese order of names, ignoring case and accents", () => {
    const rows = [
      row("2026-11-01", "Viagem", "o-1", "v"),
      row("2026-11-01", "ônibus", "o-2", "o"),
      row("2026-11-01", "Água", "o-3", "a"),
      row("2026-11-01", "casa", "o-4", "c"),
    ];
    expect(orderForExport(rows).map((r) => r.tag)).toEqual(["a", "c", "o", "v"]);
  });

  it("separates two organizers with the same name by id, and does not change its input", () => {
    const input = [row("2026-11-01", "Casa", "o-b", "b"), row("2026-11-01", "Casa", "o-a", "a")];
    expect(orderForExport(input).map((r) => r.tag)).toEqual(["a", "b"]);
    expect(input.map((r) => r.tag)).toEqual(["b", "a"]);
    expect(compareForExport(input[0]!, input[0]!)).toBe(0);
    expect(orderForExport([])).toEqual([]);
  });
});
