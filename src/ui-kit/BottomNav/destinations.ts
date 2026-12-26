// Work 261209-usability-quick-wins (FR2.1 to FR2.3): the four destinations of the fixed bottom
// navigation bar and which one the current screen belongs to. Pure, so the marking rules are
// tested without rendering.

export type DestinationId = "painel" | "lancamentos" | "cartoes" | "perfil";

export interface Destination {
  id: DestinationId;
  label: string;
  href: string;
}

/** FR2.1: Painel, Lançamentos (the organizer in use), Cartões and Perfil, in this order. */
export const DESTINATIONS: readonly Destination[] = [
  { id: "painel", label: "Painel", href: "/painel" },
  { id: "lancamentos", label: "Lançamentos", href: "/inicio" },
  { id: "cartoes", label: "Cartões", href: "/cartoes" },
  { id: "perfil", label: "Perfil", href: "/perfil" },
];

/** `/painel` and `/painel/gastos` match "/painel"; "/painelx" does not. */
function within(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

/** The screens of the organizer in use: its list, Resumo, Divisão and Membros (FR2.2). */
const ORGANIZER_SCREENS = ["/inicio", "/resumo", "/divisao", "/membros"];

/**
 * FR2.2: the destination marked for a path. Cartões also on an invoice, Perfil also on its
 * subpages; a screen of none of the four (such as Pendências) marks nothing.
 */
export function currentDestinationOf(pathname: string): DestinationId | null {
  // Intent 261206, U6: Investimentos (R13) is opened from the panel and belongs to it; U7: VR/VA
  // (R14) too.
  if (["/painel", "/investimentos", "/vr-va"].some((base) => within(pathname, base))) {
    return "painel";
  }
  if (ORGANIZER_SCREENS.some((base) => within(pathname, base))) return "lancamentos";
  if (within(pathname, "/cartoes")) return "cartoes";
  if (within(pathname, "/perfil")) return "perfil";
  return null;
}

/** FR2.3: the detail of a transaction has its own "Voltar" and no bar. */
export function showsBottomNav(pathname: string): boolean {
  return !within(pathname, "/lancamentos");
}
