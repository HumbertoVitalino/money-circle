import { describe, expect, it } from "vitest";
import { quickRecordOrder } from "./quick-record-order";

const NAMES = ["Alimentação", "Mercado", "Transporte", "Moradia", "Saúde", "Lazer", "Educação"];
const CATEGORIES = NAMES.map((name, index) => ({ categoryId: name, name, sortOrder: index }));

const names = (usage: Record<string, number>, categories = CATEGORIES) =>
  quickRecordOrder(
    categories,
    Object.entries(usage).map(([categoryId, uses]) => ({ categoryId, uses })),
  ).map((c) => c.name);

describe("quick record order (BR7.1, BR7.3)", () => {
  it("keeps the default order without any use (AC2.7.3)", () => {
    expect(names({})).toEqual(NAMES);
  });

  it("puts the most used first and completes with the others in the default order", () => {
    expect(names({ Lazer: 7, Saúde: 2 })).toEqual([
      "Lazer",
      "Saúde",
      "Alimentação",
      "Mercado",
      "Transporte",
      "Moradia",
      "Educação",
    ]);
  });

  it("takes at most 5 by use, ties broken by the default order; the rest keeps that order", () => {
    const usage = { Educação: 9, Lazer: 3, Saúde: 3, Moradia: 3, Transporte: 3, Mercado: 1 };
    expect(names(usage)).toEqual([
      "Educação",
      "Transporte",
      "Moradia",
      "Saúde",
      "Lazer",
      // Mercado has uses but is the 6th: it goes back to the default order.
      "Alimentação",
      "Mercado",
    ]);
  });

  it("ignores counts of categories that are not in the active list (NFR9.9)", () => {
    expect(names({ arquivada: 99, "de-outro-organizador": 50, Mercado: 1 }).slice(0, 3)).toEqual([
      "Mercado",
      "Alimentação",
      "Transporte",
    ]);
    expect(names({ arquivada: 99 })).toEqual(NAMES);
  });

  it("orders the same position by name and then by identifier (NFR9.9)", () => {
    const tied = [
      { categoryId: "c", name: "Pet", sortOrder: 1 },
      { categoryId: "b", name: "Pet", sortOrder: 1 },
      { categoryId: "a", name: "Zelo", sortOrder: 1 },
      { categoryId: "d", name: "Água", sortOrder: 1 },
    ];
    const ids = (list: typeof tied) => quickRecordOrder(list, []).map((c) => c.categoryId);
    expect(ids(tied)).toEqual(["d", "b", "c", "a"]);
    expect(ids([...tied].reverse())).toEqual(["d", "b", "c", "a"]);
  });
});
