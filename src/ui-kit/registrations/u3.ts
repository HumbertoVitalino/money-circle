// U3 entries of the UI extension points (contract 8): the "Membros" tab, only in shared
// organizers (F3, mockups T5 and T12).
import type { OrganizerTabV1 } from "@/ui-kit/contracts/extension-points.v1";

export const U3_ORGANIZER_TABS: readonly OrganizerTabV1[] = [
  {
    id: "members",
    label: "Membros",
    order: 40,
    href: "/membros",
    visibleWhen: (ctx) => ctx.organizerKind === "shared",
  },
];
