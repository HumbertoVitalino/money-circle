// MonthlyOverview domain: the order of the CSV lines (BR19.8, reliability-design.md, plan
// adjustment 2). The Ledger answers each window by organizer, date, recording time and id; the
// lines go by date, then by the organizer's name in Portuguese order, then by the organizer's id,
// keeping the Ledger's order inside each organizer and date (a stable sort).

const byName = new Intl.Collator("pt-BR", { sensitivity: "base" });

export interface OrderedRow {
  occurredOn: string;
  organizerName: string;
  organizerId: string;
}

export function compareForExport(a: OrderedRow, b: OrderedRow): number {
  if (a.occurredOn !== b.occurredOn) return a.occurredOn < b.occurredOn ? -1 : 1;
  const names = byName.compare(a.organizerName, b.organizerName);
  if (names !== 0) return names;
  if (a.organizerId === b.organizerId) return 0;
  return a.organizerId < b.organizerId ? -1 : 1;
}

/** A new array in export order; rows that compare equal keep their input order. */
export function orderForExport<T extends OrderedRow>(rows: readonly T[]): T[] {
  return [...rows].sort(compareForExport);
}
