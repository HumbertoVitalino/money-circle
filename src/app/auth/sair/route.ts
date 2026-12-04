import type { NextRequest, NextResponse } from "next/server";
import { redirectAfter } from "@/app/_server/redirect-response";
import { clearSessionCookies } from "@/platform/auth/cookies";

export const dynamic = "force-dynamic";

/**
 * GET /auth/sair: clears the session cookies of this browser and goes to "Entrar" (BR21.22).
 * Server Components send here when the device session no longer exists (`orSessionEnded`), so
 * there is nothing left to revoke in the provider; "?motivo=sessao" shows "Sua sessão terminou.".
 * It changes no data, so a GET is safe; the real "Sair" is a POST action (F6).
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const reason = request.nextUrl.searchParams.get("motivo");
  return redirectAfter(request, "auth.session_cleared", async (jar) => {
    clearSessionCookies(jar);
    return {
      to: reason === "sessao" ? "/entrar?aviso=sessao-encerrada" : "/entrar",
      outcome: "ok",
    };
  });
}
