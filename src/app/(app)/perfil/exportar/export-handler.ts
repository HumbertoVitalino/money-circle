// POST /perfil/exportar, server side (F5, security-design.md "Exportação como ação protegida").
// The proxy already refuses another origin and sends a request without session to "Entrar";
// this handler checks both again, so the export never depends on the proxy alone (NFR14.6):
// another origin → 403, no session → 401, both with no effect. The file is built whole before
// any byte is sent (NFR9.24) and is never stored: no-store, attachment, nosniff. The file name
// carries only the day's date (NFR7.12); the log line carries only the number of rows (NFR13.12).
import { exportTransactionsFor, reportExport } from "@/app/_server/overview-use-cases";
import type { ExportFile } from "@/monthly-overview/application/export-transactions";
import { clearSessionCookies, createMemoryCookieJar } from "@/platform/auth/cookies";
import type { Identity, PersonSession } from "@/platform/auth/identity";
import { isSessionRevoked } from "@/platform/db/errors";
import { isSameOrigin } from "@/platform/http/origin";
import { errorTypeOf } from "@/platform/log/logger";
import type { Result } from "@/shared-kernel/contracts/result.v1";

export interface ExportRequest {
  origin: string | null;
  identity: Identity | null;
  correlationId: string;
  now?: Date;
  /** U7: the request cookies, so a revoked session can be cleared from the browser. */
  cookies?: { name: string; value: string }[];
}

export interface ExportHandlerDeps {
  run?: (
    session: PersonSession,
    options: { now?: Date; correlationId: string },
  ) => Promise<Result<ExportFile>>;
  report?: typeof reportExport;
}

/** F5.6: the Perfil shows its own message; this text is for a browser without JavaScript. */
export const EXPORT_FAILED = "Não foi possível exportar. Tentar de novo.";
const SIGNED_OUT = "Sua sessão terminou. Entre de novo.";
/** U7 (BR21.22): the device session was revoked; nothing was read. */
export const SESSION_ENDED_TEXT = "Sua sessão terminou. Entre de novo para continuar.";

/** 401 that also removes the session cookies of this browser (BR21.22). */
function sessionEndedResponse(
  cookies: { name: string; value: string }[],
  correlationId: string,
): Response {
  const response = textResponse(401, SESSION_ENDED_TEXT, correlationId);
  const jar = createMemoryCookieJar(cookies);
  clearSessionCookies(jar);
  for (const { name } of jar.written) {
    response.headers.append(
      "Set-Cookie",
      `${name}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
    );
  }
  return response;
}

function textResponse(status: number, body: string, correlationId: string): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "x-correlation-id": correlationId,
    },
  });
}

function fileResponse(file: ExportFile, correlationId: string): Response {
  return new Response(file.content, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${file.fileName}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "x-correlation-id": correlationId,
    },
  });
}

export async function handleExport(
  request: ExportRequest,
  deps: ExportHandlerDeps = {},
): Promise<Response> {
  const { correlationId } = request;
  if (!isSameOrigin(request.origin)) return textResponse(403, "Forbidden", correlationId);
  if (!request.identity) return textResponse(401, SIGNED_OUT, correlationId);

  const run = deps.run ?? exportTransactionsFor;
  const report = deps.report ?? reportExport;
  const started = performance.now();
  const elapsed = () => performance.now() - started;
  try {
    const file = await run(request.identity, { now: request.now, correlationId });
    if (!file.ok) {
      await report({ correlationId, outcome: file.error.code, count: 0, durationMs: elapsed() });
      return textResponse(
        file.error.code === "NOT_FOUND" ? 404 : 422,
        EXPORT_FAILED,
        correlationId,
      );
    }
    await report({
      correlationId,
      outcome: "ok",
      count: file.value.rowCount,
      durationMs: elapsed(),
    });
    return fileResponse(file.value, correlationId);
  } catch (error) {
    if (isSessionRevoked(error)) {
      await report({
        correlationId,
        outcome: "UNAUTHENTICATED",
        count: 0,
        durationMs: elapsed(),
      });
      return sessionEndedResponse(request.cookies ?? [], correlationId);
    }
    await report({
      correlationId,
      outcome: "unexpected",
      errorType: errorTypeOf(error),
      count: 0,
      durationMs: elapsed(),
    });
    return textResponse(500, EXPORT_FAILED, correlationId);
  }
}
