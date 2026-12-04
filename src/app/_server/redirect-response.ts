// The answer of the U7 auth routes (Google, recovery link, sign out): a 303 to a clean URL with
// the cookies the server wrote, never cached and without the referrer, so a code or a token in
// the address never leaks (NFR7.16). Each call is logged and measured without personal data.
import { type NextRequest, NextResponse } from "next/server";
import { createMemoryCookieJar } from "@/platform/auth/cookies";
import { appOrigin } from "@/platform/http/origin";
import { correlationIdFrom, observe } from "@/platform/log/observe";

type Jar = ReturnType<typeof createMemoryCookieJar>;

export async function redirectAfter(
  request: NextRequest,
  route: string,
  work: (jar: Jar) => Promise<{ to: string; outcome: string }>,
  fallback = "/entrar",
): Promise<NextResponse> {
  const correlationId = correlationIdFrom(request.headers.get("x-correlation-id"));
  const jar = createMemoryCookieJar(request.cookies.getAll());
  let to = fallback;
  try {
    const result = await observe(
      route,
      correlationId,
      () => work(jar),
      (r) => r.outcome,
    );
    to = result.to;
  } catch {
    to = fallback;
  }
  const target = to.startsWith("/") ? new URL(to, appOrigin()) : new URL(to);
  const response = NextResponse.redirect(target, { status: 303 });
  for (const cookie of jar.written) {
    response.cookies.set({ name: cookie.name, value: cookie.value, ...cookie.options });
  }
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("x-correlation-id", correlationId);
  return response;
}
