// Helpers to build the contract-7 Result. Expected errors are values, never exceptions.
import type { DomainErrorCode, DomainErrorV1, Result } from "./contracts/result.v1";

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function fail<T = never>(
  code: DomainErrorCode,
  reason: string,
  fields?: DomainErrorV1["fields"],
): Result<T> {
  return { ok: false, error: fields ? { code, reason, fields } : { code, reason } };
}

/** NOT_FOUND for every access by a non-member, even when the organizer exists (FR6.8). */
export function notFound<T = never>(reason = "organizer.not_found"): Result<T> {
  return fail("NOT_FOUND", reason);
}

export function validation<T = never>(field: string, reason: string): Result<T> {
  return fail("VALIDATION", reason, [{ field, reason }]);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Identifiers in URLs and forms are opaque UUIDs (NFR7.2). */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}
