import type { NextRequest, NextResponse } from "next/server";
import { redirectAfter } from "@/app/_server/redirect-response";
import { finishGoogle, GOOGLE_FAILED_PATH } from "../google";

export const dynamic = "force-dynamic";

/** GET /auth/google/retorno?code=… (or ?error=…): back from Google to a clean URL (BR21.6–BR21.8). */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const params = request.nextUrl.searchParams;
  return redirectAfter(
    request,
    "auth.google.return",
    async (jar) => {
      const result = await finishGoogle(
        { code: params.get("code"), error: params.get("error") },
        { jar },
      );
      return { to: result.to, outcome: result.outcome };
    },
    GOOGLE_FAILED_PATH,
  );
}
