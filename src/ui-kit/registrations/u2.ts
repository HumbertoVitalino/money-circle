// U2 entries of the UI extension points (contract 8).
import type { ProfileItemV1 } from "@/ui-kit/contracts/extension-points.v1";

export const U2_PROFILE_ITEMS: readonly ProfileItemV1[] = [
  { id: "categories", label: "Categorias", order: 40, href: "/perfil/categorias" },
];
