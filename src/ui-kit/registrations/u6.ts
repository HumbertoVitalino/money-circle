// U6 entries of the UI extension points (contract 8): the "Divisão" tab (T8), the section of
// "Mais opções" and of the edit screen (T4, T6) and the mark of the TransactionRow (T5). The tab
// exists only in a shared organizer with 2 or more active members (BR20.1, FR8.9).
// Intent 261206, U3: "de quem é" replaces "Dividida / Individual". The section is the
// OwnershipChoice, in every shared organizer (BR1.1; with one active member it shows Dividida and
// Só minha, BR1.6), and the mark is the text of BR7.3 and BR6.3 from the viewer's point of view
// (rowMark); Dividida and Pessoal have no mark.
import { rowMark } from "@/ledger/domain/ownership";
import type {
  OrganizerTabV1,
  TransactionFormSectionV1,
  TransactionMarkV1,
} from "@/ui-kit/contracts/extension-points.v1";
import { OwnershipSection } from "@/ui-kit/OwnershipChoice/OwnershipChoice";

/** BR20.1: the split exists only in a shared organizer with 2 or more active members. */
export function hasSplit(ctx: {
  organizerKind: "personal" | "shared";
  activeMemberCount: number;
}): boolean {
  return ctx.organizerKind === "shared" && ctx.activeMemberCount >= 2;
}

/** Intent 261206, BR1.1, BR1.2: "De quem é" in every shared organizer, never in Pessoal. */
export function hasOwnership(ctx: { organizerKind: "personal" | "shared" }): boolean {
  return ctx.organizerKind === "shared";
}

export const U6_ORGANIZER_TABS: readonly OrganizerTabV1[] = [
  { id: "split", label: "Divisão", order: 30, href: "/divisao", visibleWhen: hasSplit },
];

export const U6_TRANSACTION_FORM_SECTIONS: readonly TransactionFormSectionV1[] = [
  { id: "ownership", order: 40, visibleWhen: hasOwnership, Component: OwnershipSection },
];

export const U6_TRANSACTION_MARKS: readonly TransactionMarkV1[] = [
  {
    id: "ownership",
    render: ({ ownership: o }) =>
      o
        ? rowMark({
            viewerMembershipId: o.viewerMembershipId,
            ownership: o.ownership,
            authorMembershipId: o.authorMembershipId,
            ownerMembershipId: o.ownerMembershipId,
            confirmationStatus: o.confirmationStatus,
            ownerEnded: o.ownerEnded,
            nameOf: (id) =>
              id === o.authorMembershipId
                ? o.authorName
                : id === o.ownerMembershipId
                  ? o.ownerName
                  : null,
          })
        : null,
  },
];
