import type { NextRequest, NextResponse } from "next/server";
import { respondToConfirmation } from "./respond";

export const dynamic = "force-dynamic";

/** GET /auth/confirmar?token_hash=…&type=email (R-08). */
export async function GET(request: NextRequest): Promise<NextResponse> {
  return respondToConfirmation(request);
}
