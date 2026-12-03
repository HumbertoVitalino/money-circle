// POST /perfil/exportar, server side (F5, security-design.md "Exportação como ação protegida").
// The proxy already refuses another origin and sends a request without session to "Entrar";
// this handler checks both again, so the export never depends on the proxy alone (NFR14.6):
// another origin → 403, no session → 401, both with no effect. The file is built whole before
// any byte is sent (NFR9.24) and is never stored: no-store, attachment, nosniff. The file name
// carries only the day's date (NFR7.12); the log line carries only the number of rows (NFR13.12).
import { exportTransactionsFor, reportExport } from "@/app/_server/overview-use-cases";
import type { ExportFile } from "@/monthly-overview/application/export-transactions";
import type { Identity } from "@/platform/auth/identity";
import { isSameOrigin } from "@/platform/http/origin";
import { errorTypeOf } from "@/platform/log/logger";
import type { Result } from "@/shared-kernel/contracts/result.v1";

export interface ExportRequest {
  origin: string | null;
  identity: Identity | null;
  correlationId: string;
  now?: Date;
}

export interface ExportHandlerDeps {
  run?: (
    personId: string,
    options: { now?: Date; correlationId: string },
  ) => Promise<Result<ExportFile>>;
  report?: typeof reportExport;
}

/** F5.6: the Perfil shows its own message; this text is for a browser without JavaScript. */
export const EXPORT_FAILED = "Não foi possível exportar. Tentar de novo.";
const SIGNED_OUT = "Sua sessão terminou. Entre de novo.";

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
    const file = await run(request.identity.personId, { now: request.now, correlationId });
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
