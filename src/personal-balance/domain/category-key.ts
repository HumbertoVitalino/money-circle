// PersonalBalance domain (intent 261206, U4; BR5.3, NFR8.9): the key that joins the categories
// of the same name from every organizer, without telling capitals, small letters and accents
// apart: trim the ends, join repeated spaces, take the accents off and lower the case.

export function categoryKey(name: string): string {
  return name.normalize("NFD").replace(/\p{M}/gu, "").trim().replace(/\s+/g, " ").toLowerCase();
}

/** One row of "Gastos por categoria" (BR5.3). */
export type JoinedCategory =
  | { kind: "category"; key: string; name: string; myShareCents: number }
  /** An organizer the caller left: its own row, without category. */
  | { kind: "left"; organizerId: string; myShareCents: number }
  /** BR3.7: the frozen quota no split expense receives, always at the end. */
  | { kind: "frozen"; myShareCents: number };

/**
 * BR5.3: the rows of the breakdown joined by key. The name shown is the one of the category with
 * the largest part (tie: the first in alphabetical order); the rows go from the largest part to
 * the smallest, then by name; the "Divisão congelada" row stays at the end.
 */
export function joinCategories(
  rows: readonly { categoryId: string | null; organizerId: string; myShareCents: number }[],
  names: ReadonlyMap<string, string>,
  leftOrganizers: ReadonlySet<string>,
): JoinedCategory[] {
  const joined = new Map<string, { total: number; names: Map<string, number> }>();
  const left = new Map<string, number>();
  let frozen = 0;
  for (const row of rows) {
    if (row.categoryId === null) {
      if (leftOrganizers.has(row.organizerId)) {
        left.set(row.organizerId, (left.get(row.organizerId) ?? 0) + row.myShareCents);
      } else {
        frozen += row.myShareCents;
      }
      continue;
    }
    const name = names.get(row.categoryId) ?? "";
    const key = categoryKey(name);
    const entry = joined.get(key) ?? { total: 0, names: new Map<string, number>() };
    entry.total += row.myShareCents;
    entry.names.set(name, (entry.names.get(name) ?? 0) + row.myShareCents);
    joined.set(key, entry);
  }
  const categories: JoinedCategory[] = [...joined].map(([key, entry]) => {
    const [name] = [...entry.names].sort(
      ([na, ca], [nb, cb]) => cb - ca || (na < nb ? -1 : na > nb ? 1 : 0),
    )[0]!;
    return { kind: "category", key, name, myShareCents: entry.total };
  });
  const leftRows: JoinedCategory[] = [...left].map(([organizerId, myShareCents]) => ({
    kind: "left",
    organizerId,
    myShareCents,
  }));
  const label = (row: JoinedCategory) =>
    row.kind === "category" ? row.name : row.kind === "left" ? row.organizerId : "";
  const ordered = [...categories, ...leftRows].sort(
    (a, b) =>
      b.myShareCents - a.myShareCents || (label(a) < label(b) ? -1 : label(a) > label(b) ? 1 : 0),
  );
  return frozen > 0 ? [...ordered, { kind: "frozen", myShareCents: frozen }] : ordered;
}
