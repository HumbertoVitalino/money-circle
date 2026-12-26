// U7 (BR21.22, NFR14.15): a Server Component whose device session was revoked while the page was
// open (signed out on this or another device, password changed, account deleted, 30 idle days)
// goes to /auth/sair, which clears the cookies and shows "Sua sessão terminou." on "Entrar".
// Nothing was read: the person transaction refused before any work.
import { redirect } from "next/navigation";
import { isSessionRevoked } from "@/platform/db/errors";

export const SESSION_ENDED_PATH = "/auth/sair?motivo=sessao";

/** Awaits a page read; a revoked session redirects, any other failure is rethrown. */
export async function orSessionEnded<T>(
  work: Promise<T>,
  goTo: (path: string) => never = redirect,
): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (isSessionRevoked(error)) goTo(SESSION_ENDED_PATH);
    throw error;
  }
}
