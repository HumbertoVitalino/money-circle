// Forged-request protection (NFR14.2): every action that changes data checks that the Origin
// header is the application's own origin (APP_ORIGIN). The framework does a similar check; this
// layer repeats it on purpose, with its own test, so the protection does not depend on it.
import { ServerConfigurationError } from "@/platform/db/errors";

/** HTTP methods that never change data. */
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function isSafeMethod(method: string): boolean {
  return SAFE_METHODS.has(method.toUpperCase());
}

export function appOrigin(): string {
  const value = process.env.APP_ORIGIN;
  if (!value) throw new ServerConfigurationError("APP_ORIGIN");
  return new URL(value).origin;
}

/** True only when the request's Origin header is exactly the application's origin. */
export function isSameOrigin(
  originHeader: string | null | undefined,
  expected = appOrigin(),
): boolean {
  if (!originHeader || originHeader === "null") return false;
  try {
    return new URL(originHeader).origin === new URL(expected).origin;
  } catch {
    return false;
  }
}

export class ForbiddenOriginError extends Error {
  override readonly name = "ForbiddenOriginError";
  readonly status = 403;
  constructor() {
    super("Request refused: origin does not match the application");
  }
}

/** Throws ForbiddenOriginError, with no effect, when the origin is not the application's. */
export function assertSameOrigin(originHeader: string | null | undefined, expected?: string): void {
  if (!isSameOrigin(originHeader, expected)) throw new ForbiddenOriginError();
}
