// Health check (NFR9.6, NFR13.4): calls private.health() through the path without a person.
// Any failure (database down or paused) is "indisponível"; the details are only logged by type.
import { randomUUID } from "node:crypto";
import { withServerCall } from "@/platform/db/server-call";
import { errorTypeOf, writeLog } from "@/platform/log/logger";

export async function checkHealth(
  call: () => Promise<boolean> = () => withServerCall("private.health", {}),
): Promise<boolean> {
  const started = performance.now();
  let healthy = false;
  let errorType: string | undefined;
  try {
    healthy = (await call()) === true;
  } catch (error) {
    errorType = errorTypeOf(error);
  }
  writeLog({
    ts: new Date().toISOString(),
    level: healthy ? "info" : "error",
    correlationId: randomUUID(),
    route: "api:saude",
    outcome: healthy ? "ok" : "unexpected",
    errorType: errorType ?? (healthy ? undefined : "HealthCheckFailed"),
    durationMs: performance.now() - started,
  });
  return healthy;
}
