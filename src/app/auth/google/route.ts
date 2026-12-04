import type { NextRequest, NextResponse } from "next/server";
import { redirectAfter } from "@/app/_server/redirect-response";
import { GOOGLE_FAILED_PATH, startGoogle } from "./google";

export const dynamic = "force-dynamic";

/** POST /auth/google: "Entrar com Google" starts the PKCE flow (BR21.6). The proxy checks the origin. */
export async function POST(request: NextRequest): Promise<NextResponse> {
  return redirectAfter(
    request,
    "auth.google.start",
    async (jar) => {
      const result = await startGoogle({ jar });
      return { to: result.to, outcome: result.outcome };
    },
    GOOGLE_FAILED_PATH,
  );
}
