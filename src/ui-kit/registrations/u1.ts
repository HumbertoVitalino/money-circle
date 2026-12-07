// U1 entries of the UI extension points (contract 8).
import type { OrganizerTabV1, ProfileItemV1 } from "@/ui-kit/contracts/extension-points.v1";

export const U1_ORGANIZER_TABS: readonly OrganizerTabV1[] = [
  { id: "transactions", label: "Lançamentos", order: 10, href: "/inicio", visibleWhen: () => true },
];

export const U1_PROFILE_ITEMS: readonly ProfileItemV1[] = [
  { id: "account", label: "Nome e email", order: 10, href: "/perfil" },
  // Intent 261206, U1 (R3): the person's own income, the first item after the name and email.
  { id: "income", label: "Rendimentos", order: 15, href: "/perfil/rendimentos" },
];
