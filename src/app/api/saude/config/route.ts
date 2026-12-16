import { type NextRequest, NextResponse } from "next/server";
import { HEALTH_TOKEN_HEADER } from "../email/email-health";
import { checkConfigHealth } from "./config-health";

export const dynamic = "force-dynamic";

/** GET /api/saude/config with the x-health-check-token header (U7, deliver.yml stage 7). */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const answer = checkConfigHealth(request.headers.get(HEALTH_TOKEN_HEADER), {
    expectedToken: process.env.HEALTH_CHECK_TOKEN,
    sessionMetaSecret: process.env.SESSION_META_SECRET,
    privacyContactEmail: process.env.PRIVACY_CONTACT_EMAIL,
  });
  return NextResponse.json(answer.body, {
    status: answer.status,
    headers: { "Cache-Control": "no-store" },
  });
}
