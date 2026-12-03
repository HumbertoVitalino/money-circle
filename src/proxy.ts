// Request proxy (Next.js 16 `proxy`, formerly `middleware`): runs on the server before every
// page, action and route (security-design §1, observability-design.md).
// 1. Generates the correlation id and returns it in the response header (NFR13.2).
// 2. Refuses data-changing requests from another origin with 403 and no effect (NFR14.2).
// 3. Validates the session and refreshes it near expiry, rewriting the cookies (NFR14.1).
// 4. Sends protected pages without a valid session to "Entrar".
import { randomUUID } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { CORRELATION_HEADER } from "@/app/_server/request";
import type { CookieJar } from "@/platform/auth/cookies";
import { identityFromClient } from "@/platform/auth/identity";
import { createAuthClient } from "@/platform/auth/supabase-server";
import { isSafeMethod, isSameOrigin } from "@/platform/http/origin";

// U4 adds the edit screen "/lancamentos/<id>" (T6); U5 the summary "/resumo" (T7); U6 the split
// "/divisao" (T8). The export, POST /perfil/exportar, is under "/perfil".
const PROTECTED_PREFIXES = [
  "/inicio",
  "/perfil",
  "/membros",
  "/lancamentos",
  "/resumo",
  "/divisao",
];

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const correlationId = randomUUID();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(CORRELATION_HEADER, correlationId);

  if (!isSafeMethod(request.method) && !isSameOrigin(request.headers.get("origin"))) {
    return new NextResponse("Forbidden", {
      status: 403,
      headers: { [CORRELATION_HEADER]: correlationId, "Cache-Control": "no-store" },
    });
  }

  const pending: { name: string; value: string; options: Record<string, unknown> }[] = [];
  const jar: CookieJar = {
    getAll: () => request.cookies.getAll().map(({ name, value }) => ({ name, value })),
    set(name, value, options) {
      request.cookies.set(name, value);
      pending.push({ name, value, options: options as Record<string, unknown> });
    },
  };

  const path = request.nextUrl.pathname;
  let signedIn = false;
  if (!path.startsWith("/api/")) {
    try {
      signedIn = (await identityFromClient(createAuthClient(jar))) !== null;
    } catch {
      signedIn = false;
    }
  }

  let response: NextResponse;
  if (
    !signedIn &&
    PROTECTED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
  ) {
    response = NextResponse.redirect(new URL("/entrar", request.url));
  } else {
    requestHeaders.set("cookie", request.cookies.toString());
    response = NextResponse.next({ request: { headers: requestHeaders } });
  }
  for (const cookie of pending) {
    response.cookies.set({ name: cookie.name, value: cookie.value, ...cookie.options });
  }
  if (pending.length > 0) response.headers.set("Cache-Control", "private, no-store");
  response.headers.set(CORRELATION_HEADER, correlationId);
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico|woff2?)$).*)",
  ],
};
