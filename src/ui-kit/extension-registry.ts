// Registry of the UI extension points (contract 8). Each Unit adds its own entries in its own
// file and lists it here; U1 registers the "Lançamentos" tab and the profile's name and email.
import type {
  OrganizerTabV1,
  ProfileItemV1,
  TransactionFormSectionV1,
  TransactionMarkV1,
} from "./contracts/extension-points.v1";
import { U1_ORGANIZER_TABS, U1_PROFILE_ITEMS } from "./registrations/u1";
import { U2_PROFILE_ITEMS } from "./registrations/u2";

export const ORGANIZER_TABS: readonly OrganizerTabV1[] = [...U1_ORGANIZER_TABS];
export const PROFILE_ITEMS: readonly ProfileItemV1[] = [...U1_PROFILE_ITEMS, ...U2_PROFILE_ITEMS];
export const TRANSACTION_FORM_SECTIONS: readonly TransactionFormSectionV1[] = [];
export const TRANSACTION_MARKS: readonly TransactionMarkV1[] = [];

export function visibleTabs(ctx: {
  organizerKind: "personal" | "shared";
  activeMemberCount: number;
}) {
  return ORGANIZER_TABS.filter((tab) => tab.visibleWhen(ctx)).sort((a, b) => a.order - b.order);
}

export function profileItems(): ProfileItemV1[] {
  return [...PROFILE_ITEMS].sort((a, b) => a.order - b.order);
}
