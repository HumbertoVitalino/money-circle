// The answer of the confirmation link (R-08), shared by /auth/confirmar and, while following an
// invitation, /auth/confirmar/convite/<código> (U3, BR10.6): confirm the email, write the session
// cookies, activate the person and redirect.
import { type NextRequest, NextResponse } from "next/server";
import { activateSignedInPerson } from "@/app/_server/use-cases";
import { createMemoryCookieJar } from "@/platform/auth/cookies";
import { appOrigin } from "@/platform/http/origin";
import { correlationIdFrom, observe } from "@/platform/log/observe";
import { confirmEmail } from "./confirm";

export async function respondToConfirmation(
  request: NextRequest,
  options: { afterConfirm?: string } = {},
): Promise<NextResponse> {
  const correlationId = correlationIdFrom(request.headers.get("x-correlation-id"));
  const jar = createMemoryCookieJar(request.cookies.getAll());
  let redirectTo = "/entrar?link=indisponivel";
  try {
    const outcome = await observe(
      "route:auth/confirmar",
      correlationId,
      () =>
        confirmEmail(
          {
            tokenHash: request.nextUrl.searchParams.get("token_hash"),
            type: request.nextUrl.searchParams.get("type"),
          },
          { jar, activate: activateSignedInPerson },
        ),
      (result) =>
        result.kind === "confirmed"
          ? "ok"
          : result.kind === "invalid_link"
            ? "VALIDATION"
            : "UNAVAILABLE",
    );
    redirectTo =
      outcome.kind === "confirmed" && options.afterConfirm
        ? options.afterConfirm
        : outcome.redirectTo;
  } catch {
    redirectTo = "/entrar?link=indisponivel";
  }

  const response = NextResponse.redirect(new URL(redirectTo, appOrigin()), { status: 303 });
  for (const cookie of jar.written) {
    response.cookies.set({ name: cookie.name, value: cookie.value, ...cookie.options });
  }
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("x-correlation-id", correlationId);
  return response;
}
