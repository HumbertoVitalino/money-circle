// U5 entries of the UI extension points (contract 8): the "Resumo" tab, in every organizer
// (T7, F2), and the profile item "Exportar meus dados (CSV)", the first one of the profile (T13,
// F5). The export item is a form that posts to its address, never a link (security-design.md).
import type { OrganizerTabV1, ProfileItemV1 } from "@/ui-kit/contracts/extension-points.v1";

/** The id of the export item, which the profile renders as a form (POST /perfil/exportar). */
export const EXPORT_PROFILE_ITEM_ID = "export";

export const U5_ORGANIZER_TABS: readonly OrganizerTabV1[] = [
  { id: "summary", label: "Resumo", order: 20, href: "/resumo", visibleWhen: () => true },
];

export const U5_PROFILE_ITEMS: readonly ProfileItemV1[] = [
  {
    id: EXPORT_PROFILE_ITEM_ID,
    label: "Exportar meus dados (CSV)",
    order: 20,
    href: "/perfil/exportar",
  },
];
