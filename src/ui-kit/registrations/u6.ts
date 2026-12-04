// U6 entries of the UI extension points (contract 8): the "Divisão" tab (T8), the "split-mode"
// section of "Mais opções" and of the edit screen (T4, T6) and the "split" mark of the
// TransactionRow (T5). The tab and the section exist only in a shared organizer with 2 or more
// active members (BR20.1, FR8.9); the mark shows "dividida" or "individual" for the expenses of
// shared organizers, never for incomes or Pessoal (BR20.7).
import type {
  OrganizerTabV1,
  TransactionFormSectionV1,
  TransactionMarkV1,
} from "@/ui-kit/contracts/extension-points.v1";
import { SplitModeSection } from "@/ui-kit/SplitMode/SplitModeSection";

/** BR20.1: the split exists only in a shared organizer with 2 or more active members. */
export function hasSplit(ctx: {
  organizerKind: "personal" | "shared";
  activeMemberCount: number;
}): boolean {
  return ctx.organizerKind === "shared" && ctx.activeMemberCount >= 2;
}

export const U6_ORGANIZER_TABS: readonly OrganizerTabV1[] = [
  { id: "split", label: "Divisão", order: 30, href: "/divisao", visibleWhen: hasSplit },
];

export const U6_TRANSACTION_FORM_SECTIONS: readonly TransactionFormSectionV1[] = [
  { id: "split-mode", order: 40, visibleWhen: hasSplit, Component: SplitModeSection },
];

export const U6_TRANSACTION_MARKS: readonly TransactionMarkV1[] = [
  {
    id: "split",
    render: (tx) =>
      tx.splitMode === "split" ? "dividida" : tx.splitMode === "individual" ? "individual" : null,
  },
];
