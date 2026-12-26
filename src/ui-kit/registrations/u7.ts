// U7 entries of the UI extension points (contract 8): the profile items "Tema", "Privacidade e
// dados", "Sair" and "Excluir minha conta" (destructive), after the items of U2 to U5, in the
// order of mockups.md T13 (F7). The profile renders "Tema", "Sair" and "Excluir minha conta" as
// controls (a radio group and two POST actions), never as plain links (NFR14.11).
import type { ProfileItemV1 } from "@/ui-kit/contracts/extension-points.v1";

export const THEME_PROFILE_ITEM_ID = "theme";
export const PRIVACY_PROFILE_ITEM_ID = "privacy";
export const SIGN_OUT_PROFILE_ITEM_ID = "sign-out";
export const DELETE_ACCOUNT_PROFILE_ITEM_ID = "delete-account";

export const U7_PROFILE_ITEMS: readonly ProfileItemV1[] = [
  { id: THEME_PROFILE_ITEM_ID, label: "Tema", order: 60, href: "/perfil#tema" },
  {
    id: PRIVACY_PROFILE_ITEM_ID,
    label: "Privacidade e dados",
    order: 70,
    href: "/perfil/privacidade",
  },
  { id: SIGN_OUT_PROFILE_ITEM_ID, label: "Sair", order: 80, href: "/perfil#sair" },
  {
    id: DELETE_ACCOUNT_PROFILE_ITEM_ID,
    label: "Excluir minha conta",
    order: 90,
    href: "/perfil#excluir",
    destructive: true,
  },
];
