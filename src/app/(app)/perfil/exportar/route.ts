import type { NextRequest } from "next/server";
import { CORRELATION_HEADER } from "@/app/_server/request";
import type { CookieJar } from "@/platform/auth/cookies";
import { getIdentity, type Identity } from "@/platform/auth/identity";
import { correlationIdFrom } from "@/platform/log/observe";
import { handleExport } from "./export-handler";

export const dynamic = "force-dynamic";
// NFR1.20: the file is ready in up to 8 s; the function may run up to 10 s (Vercel free plan).
export const maxDuration = 10;

/**
 * POST /perfil/exportar (F5): the CSV of every organizer of the person. Outside /api/, so the
 * proxy checks the origin and the session as for any page of the app (NFR14.6); the handler
 * reads the identity of the session itself. The session refresh stays with the proxy.
 */
export async function POST(request: NextRequest): Promise<Response> {
  const correlationId = correlationIdFrom(request.headers.get(CORRELATION_HEADER));
  const jar: CookieJar = {
    getAll: () => request.cookies.getAll().map(({ name, value }) => ({ name, value })),
    set: () => {},
  };
  let identity: Identity | null = null;
  try {
    identity = await getIdentity(jar);
  } catch {
    identity = null;
  }
  return handleExport({
    origin: request.headers.get("origin"),
    identity,
    correlationId,
    cookies: jar.getAll(),
  });
}
