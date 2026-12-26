import { NextResponse } from "next/server";
import { checkHealth } from "./health";

export const dynamic = "force-dynamic";

/** GET /api/saude (NFR9.6): 200 {"status":"ok"} or 503 {"status":"indisponível"}, no details. */
export async function GET(): Promise<NextResponse> {
  const healthy = await checkHealth();
  return NextResponse.json(
    { status: healthy ? "ok" : "indisponível" },
    { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
