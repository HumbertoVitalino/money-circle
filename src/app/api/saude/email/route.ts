import { type NextRequest, NextResponse } from "next/server";
import { checkInvitationSmtp } from "@/app/_server/organizer-use-cases";
import { checkEmailHealth, HEALTH_TOKEN_HEADER } from "./email-health";

export const dynamic = "force-dynamic";

/** GET /api/saude/email with the x-health-check-token header (U3, deliver.yml stage 7). */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const answer = await checkEmailHealth(request.headers.get(HEALTH_TOKEN_HEADER), {
    expected: process.env.HEALTH_CHECK_TOKEN,
    verify: checkInvitationSmtp,
  });
  return NextResponse.json(answer.body, {
    status: answer.status,
    headers: { "Cache-Control": "no-store" },
  });
}
