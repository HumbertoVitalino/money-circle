import { describe, expect, it } from "vitest";
import { categoryKey, joinCategories } from "./category-key";

// Intent 261206, U4 (BR5.3; NFR8.9): the key ignores the ends, repeated spaces, capitals and
// accents; the breakdown joins the categories of the same key from every organizer.

describe("categoryKey", () => {
  it("gives the same key to every spelling of Mercado", () => {
    for (const name of ["Mercado", " mercado ", "MERCADO", "Mércado", "  Mercádo "]) {
      expect(categoryKey(name)).toBe("mercado");
    }
  });

  it("keeps a different name apart, and joins repeated spaces", () => {
    expect(categoryKey("Mercado 2")).toBe("mercado 2");
    expect(categoryKey("Mercado  2")).toBe("mercado 2");
    expect(categoryKey("Saúde")).toBe("saude");
  });
});

describe("joinCategories", () => {
  const names = new Map([
    ["c1", "Mercado"],
    ["c2", "mercado"],
    ["c3", "Saúde"],
    ["c4", "Lazer"],
  ]);

  it("sums the same key, shows the name with the largest part, largest first", () => {
    const rows = joinCategories(
      [
        { categoryId: "c1", organizerId: "o1", myShareCents: 100 },
        { categoryId: "c2", organizerId: "o2", myShareCents: 300 },
        { categoryId: "c3", organizerId: "o1", myShareCents: 250 },
      ],
      names,
      new Set(),
    );
    expect(rows).toEqual([
      { kind: "category", key: "mercado", name: "mercado", myShareCents: 400 },
      { kind: "category", key: "saude", name: "Saúde", myShareCents: 250 },
    ]);
  });

  it("a tie of names takes the first in alphabetical order; a tie of parts sorts by name", () => {
    const rows = joinCategories(
      [
        { categoryId: "c1", organizerId: "o1", myShareCents: 100 },
        { categoryId: "c2", organizerId: "o2", myShareCents: 100 },
        { categoryId: "c4", organizerId: "o1", myShareCents: 200 },
      ],
      names,
      new Set(),
    );
    expect(rows.map((r) => (r.kind === "category" ? r.name : r.kind))).toEqual([
      "Lazer",
      "Mercado",
    ]);
  });

  it("keeps the organizer she left on its own row and the frozen quota at the end", () => {
    const rows = joinCategories(
      [
        { categoryId: null, organizerId: "frozen-org", myShareCents: 900 },
        { categoryId: null, organizerId: "left-org", myShareCents: 50 },
        { categoryId: "c3", organizerId: "o1", myShareCents: 10 },
      ],
      names,
      new Set(["left-org"]),
    );
    expect(rows).toEqual([
      { kind: "left", organizerId: "left-org", myShareCents: 50 },
      { kind: "category", key: "saude", name: "Saúde", myShareCents: 10 },
      { kind: "frozen", myShareCents: 900 },
    ]);
  });
});
