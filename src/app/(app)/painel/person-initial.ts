// Intent 261214 (FR6.1): the letter of the Perfil shortcut on the panel, from the person's name or,
// without one, from her email. Decorative: the link is named "Perfil".
import type { Identity } from "@/platform/auth/identity";

export function personInitial(
  identity: Pick<Identity, "displayName" | "verifiedEmail">,
): string | null {
  const text = identity.displayName?.trim() || identity.verifiedEmail.trim();
  // The first letter or digit, whole even when it takes more than one UTF-16 unit.
  const first = /[\p{L}\p{N}]/u.exec(text)?.[0];
  return first ? first.toLocaleUpperCase("pt-BR") : null;
}
