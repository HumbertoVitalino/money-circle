// U4 entries of the UI extension points (contract 8): the profile items "Cartões" and
// "Lançamentos recorrentes" (T13, in the order of mockups.md), the TransactionRow marks
// "recorrente" and "n/N" (T5, BR14.8) and the form sections of the quick record and the edit
// screen (T4, T6): description in both, "Repetir todo mês" and "Parcelar no cartão" when creating.
import type {
  ProfileItemV1,
  TransactionFormSectionV1,
  TransactionMarkV1,
} from "@/ui-kit/contracts/extension-points.v1";
import {
  DescriptionSection,
  InstallmentsSection,
  RecurringSection,
} from "@/ui-kit/QuickAdd/sections";

export const U4_PROFILE_ITEMS: readonly ProfileItemV1[] = [
  // Intent 261206, U5: the cards have their own screen, R10 (/perfil/cartoes redirects there).
  { id: "cards", label: "Cartões", order: 30, href: "/cartoes" },
  { id: "recurring", label: "Lançamentos recorrentes", order: 50, href: "/perfil/recorrentes" },
];

export const U4_TRANSACTION_MARKS: readonly TransactionMarkV1[] = [
  { id: "recurring", render: (tx) => (tx.recurring ? "recorrente" : null) },
  {
    id: "installment",
    render: (tx) => (tx.installment ? `${tx.installment.number}/${tx.installment.count}` : null),
  },
];

export const U4_TRANSACTION_FORM_SECTIONS: readonly TransactionFormSectionV1[] = [
  { id: "description", order: 10, visibleWhen: () => true, Component: DescriptionSection },
  {
    id: "recurring",
    order: 20,
    visibleWhen: (ctx) => ctx.mode === "create",
    Component: RecurringSection,
  },
  {
    id: "installments",
    order: 30,
    visibleWhen: (ctx) => ctx.mode === "create",
    Component: InstallmentsSection,
  },
];
