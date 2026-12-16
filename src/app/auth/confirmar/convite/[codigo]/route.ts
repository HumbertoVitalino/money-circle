import type { NextRequest, NextResponse } from "next/server";
import { isInviteCode } from "@/organizers/domain/invite-code";
import { respondToConfirmation } from "../../respond";

export const dynamic = "force-dynamic";

/**
 * GET /auth/confirmar/convite/<código>?token_hash=…&type=email (U3, BR10.6): the confirmation
 * of a sign-up made while following an invitation. Once confirmed, the browser goes to the
 * invitation link, which accepts it even on a device other than the sign-up's.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ codigo: string }> },
): Promise<NextResponse> {
  const { codigo } = await context.params;
  return respondToConfirmation(request, {
    afterConfirm: isInviteCode(codigo) ? `/convite/${codigo}` : undefined,
  });
}
