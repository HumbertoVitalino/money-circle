// Registry of the UI extension points (contract 8). Each Unit adds its own entries in its own
// file and lists it here; U1 registers the "Lançamentos" tab and the profile's name and email.
// U6 adds the "Divisão" tab, the "ownership" form section and the "de quem é" marks (the
// "split-mode" section and the "split" mark until intent 261206 U3). U7 adds the profile items
// "Tema", "Privacidade e dados", "Sair" and "Excluir minha conta".
import type {
  OrganizerTabV1,
  ProfileItemV1,
  TransactionFormSectionV1,
  TransactionMarkV1,
} from "./contracts/extension-points.v1";
import { U1_ORGANIZER_TABS, U1_PROFILE_ITEMS } from "./registrations/u1";
import { U2_PROFILE_ITEMS } from "./registrations/u2";
import { U3_ORGANIZER_TABS } from "./registrations/u3";
import {
  U4_PROFILE_ITEMS,
  U4_TRANSACTION_FORM_SECTIONS,
  U4_TRANSACTION_MARKS,
} from "./registrations/u4";
import { U5_ORGANIZER_TABS, U5_PROFILE_ITEMS } from "./registrations/u5";
import {
  U6_ORGANIZER_TABS,
  U6_TRANSACTION_FORM_SECTIONS,
  U6_TRANSACTION_MARKS,
} from "./registrations/u6";
import { U7_PROFILE_ITEMS } from "./registrations/u7";

export const ORGANIZER_TABS: readonly OrganizerTabV1[] = [
  ...U1_ORGANIZER_TABS,
  ...U3_ORGANIZER_TABS,
  ...U5_ORGANIZER_TABS,
  ...U6_ORGANIZER_TABS,
];
export const PROFILE_ITEMS: readonly ProfileItemV1[] = [
  ...U1_PROFILE_ITEMS,
  ...U2_PROFILE_ITEMS,
  ...U4_PROFILE_ITEMS,
  ...U5_PROFILE_ITEMS,
  ...U7_PROFILE_ITEMS,
];
export const TRANSACTION_FORM_SECTIONS: readonly TransactionFormSectionV1[] = [
  ...U4_TRANSACTION_FORM_SECTIONS,
  ...U6_TRANSACTION_FORM_SECTIONS,
];
export const TRANSACTION_MARKS: readonly TransactionMarkV1[] = [
  ...U4_TRANSACTION_MARKS,
  ...U6_TRANSACTION_MARKS,
];

export function visibleTabs(ctx: {
  organizerKind: "personal" | "shared";
  activeMemberCount: number;
}) {
  return ORGANIZER_TABS.filter((tab) => tab.visibleWhen(ctx)).sort((a, b) => a.order - b.order);
}

export function profileItems(): ProfileItemV1[] {
  return [...PROFILE_ITEMS].sort((a, b) => a.order - b.order);
}

/** The marks of a TransactionRow, in the order of the registrations (T5). */
export function transactionMarks(tx: Parameters<TransactionMarkV1["render"]>[0]): string[] {
  return TRANSACTION_MARKS.map((mark) => mark.render(tx)).filter(
    (text): text is string => text !== null,
  );
}

/** The sections of "Mais opções" and of the edit screen for a context, in their order. */
export function formSections(
  ctx: Parameters<TransactionFormSectionV1["visibleWhen"]>[0],
): TransactionFormSectionV1[] {
  return TRANSACTION_FORM_SECTIONS.filter((s) => s.visibleWhen(ctx)).sort(
    (a, b) => a.order - b.order,
  );
}
