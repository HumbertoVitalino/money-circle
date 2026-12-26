import { describe, expect, it } from "vitest";
import { emptyUsageText, LEFT_ORGANIZER_LABEL, usageView } from "./usage";

// Intent 261206, U7: the month's use of a benefit as the screen shows it (BR1.7).
const names = {
  organizer: (id: string) => ({ casa: "Casa", pessoal: "Pessoal" })[id] ?? null,
  category: (id: string) => ({ mercado: "Mercado", restaurante: "Restaurante" })[id] ?? null,
};

describe("usageView", () => {
  it("names each line and sums the month", () => {
    const view = usageView(
      [
        { organizerId: "pessoal", categoryId: "restaurante", totalCents: 6_000, count: 1 },
        { organizerId: "casa", categoryId: "mercado", totalCents: 9_000, count: 2 },
      ],
      names,
    );
    expect(view.lines.map((l) => [l.organizerName, l.categoryName, l.totalCents])).toEqual([
      ["Casa", "Mercado", 9_000],
      ["Pessoal", "Restaurante", 6_000],
    ]);
    expect(view.totalCents).toBe(15_000);
    expect(view.count).toBe(3);
  });

  it("shows the organizers she left as one line without category, last", () => {
    const view = usageView(
      [
        { organizerId: null, categoryId: null, totalCents: 40_000, count: 4 },
        { organizerId: "casa", categoryId: "mercado", totalCents: 1_000, count: 1 },
      ],
      names,
    );
    expect(view.lines.at(-1)).toEqual({
      key: "left",
      organizerName: LEFT_ORGANIZER_LABEL,
      categoryName: null,
      totalCents: 40_000,
      count: 4,
    });
  });

  it("an organizer the reader no longer finds keeps the line under the left label", () => {
    const view = usageView(
      [{ organizerId: "gone", categoryId: "x", totalCents: 1, count: 1 }],
      names,
    );
    expect(view.lines[0]).toMatchObject({
      organizerName: LEFT_ORGANIZER_LABEL,
      categoryName: null,
    });
  });

  it("an empty month has no lines and zero", () => {
    expect(usageView([], names)).toEqual({ lines: [], totalCents: 0, count: 0 });
  });

  it("the empty text names the kind and the month in Portuguese", () => {
    expect(emptyUsageText("VR", "2026-12")).toBe(
      "Os gastos pagos com VR em dezembro aparecem aqui.",
    );
    expect(emptyUsageText("VA", "2026-03")).toBe("Os gastos pagos com VA em março aparecem aqui.");
  });

  it("a sum outside the safe integer range is a defect", () => {
    expect(() =>
      usageView(
        [
          { organizerId: "casa", categoryId: "a", totalCents: Number.MAX_SAFE_INTEGER, count: 1 },
          { organizerId: "casa", categoryId: "b", totalCents: 1, count: 1 },
        ],
        names,
      ),
    ).toThrow(RangeError);
  });
});
