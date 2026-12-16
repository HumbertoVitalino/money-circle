// PersonalBalance domain (intent 261206, U4; NFR3.26): the four sums of the panel close to the
// cent: the caller's part of the month's expenses, the organizer rows, the category rows and the
// lines of the month list. A difference is a defect (balance.sum_mismatch), never shown.
import { sumCents } from "@/shared-kernel/money";

export interface PanelSums {
  myExpensesCents: number;
  byOrganizer: readonly { myShareCents: number }[];
  byCategory: readonly { myShareCents: number }[];
  /** Absent when the list was not read. */
  lines?: readonly { myValueCents: number }[];
}

export type Reconciled =
  | { ok: true }
  | { ok: false; error: "MISMATCH"; sums: ("byOrganizer" | "byCategory" | "lines")[] }
  | { ok: false; error: "OVERFLOW" };

export function reconcile(sums: PanelSums): Reconciled {
  const checks: ["byOrganizer" | "byCategory" | "lines", readonly number[]][] = [
    ["byOrganizer", sums.byOrganizer.map((r) => r.myShareCents)],
    ["byCategory", sums.byCategory.map((r) => r.myShareCents)],
  ];
  if (sums.lines) checks.push(["lines", sums.lines.map((l) => l.myValueCents)]);
  const wrong: ("byOrganizer" | "byCategory" | "lines")[] = [];
  for (const [name, values] of checks) {
    const total = sumCents(values);
    if (!total.ok) return { ok: false, error: "OVERFLOW" };
    if (total.cents !== sums.myExpensesCents) wrong.push(name);
  }
  return wrong.length === 0 ? { ok: true } : { ok: false, error: "MISMATCH", sums: wrong };
}
