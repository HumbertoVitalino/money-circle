import { type NextRequest, NextResponse } from "next/server";
import { isInviteCode } from "@/organizers/domain/invite-code";
import { appOrigin } from "@/platform/http/origin";
import { correlationIdFrom, observe } from "@/platform/log/observe";
import { INVITE_COOKIE, INVITE_COOKIE_OPTIONS } from "../invite-cookie";

export const dynamic = "force-dynamic";

/**
 * GET /convite/<código> (F5, security-design.md "Código do convite e link"): keeps the code in
 * the short-lived cookie and sends the browser to /convite, so the code leaves the address at
 * once. No referrer and no cache, so the code is not passed on nor stored by the browser.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ codigo: string }> },
): Promise<NextResponse> {
  const correlationId = correlationIdFrom(request.headers.get("x-correlation-id"));
  const { codigo } = await context.params;
  const valid = await observe(
    "invitation.open",
    correlationId,
    async () => isInviteCode(codigo),
    (wellFormed) => (wellFormed ? "ok" : "VALIDATION"),
  ).catch(() => false);

  const response = NextResponse.redirect(new URL("/convite", appOrigin()), { status: 303 });
  response.cookies.set({
    name: INVITE_COOKIE,
    value: valid ? codigo : "",
    ...INVITE_COOKIE_OPTIONS,
    ...(valid ? {} : { maxAge: 0 }),
  });
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("x-correlation-id", correlationId);
  return response;
}
