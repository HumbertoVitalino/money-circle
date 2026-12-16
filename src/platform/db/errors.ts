// Unexpected failures of the data access layer. They are exceptions (contract 7): the logger
// records only their type, never their message (NFR13.1).
import { DrizzleQueryError } from "drizzle-orm";

/** A use case tried to open a transaction without a person (NFR4.5). */
export class MissingIdentityError extends Error {
  override readonly name = "MissingIdentityError";
  constructor() {
    super("A person transaction needs a valid personId");
  }
}

/** SQLSTATE raised by private.assert_live_session (U7 security migration). */
export const SESSION_REVOKED_SQLSTATE = "P0401";

/**
 * U7 (NFR14.15, BR21.22): the device session of the access token no longer exists (signed out,
 * password changed, account deleted or 30 idle days). Nothing was read or written.
 */
export class SessionRevokedError extends Error {
  override readonly name = "SessionRevokedError";
  constructor() {
    super("SESSION_REVOKED");
  }
}

/**
 * Whether `error`, or an error it wraps (observe rethrows as UnexpectedError with the original as
 * `cause`), is a SessionRevokedError.
 */
export function isSessionRevoked(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current instanceof Error; depth += 1) {
    if (current instanceof SessionRevokedError) return true;
    current = current.cause;
  }
  return false;
}

/** The database could not be reached, e.g. a paused free-plan project (NFR9.5). */
export class DatabaseUnavailableError extends Error {
  override readonly name = "DatabaseUnavailableError";
  constructor(options?: { cause?: unknown }) {
    super("Database unavailable", options);
  }
}

/** The environment lacks a required server variable. */
export class ServerConfigurationError extends Error {
  override readonly name = "ServerConfigurationError";
  constructor(variable: string) {
    super(`Missing server environment variable ${variable}`);
  }
}

const CONNECTION_ERROR_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
  "ETIMEDOUT",
  "EAI_AGAIN",
  "CONNECT_TIMEOUT",
  "CONNECTION_CLOSED",
  "CONNECTION_ENDED",
  "CONNECTION_DESTROYED",
  "QUERY_TIMEOUT",
  // Postgres: cannot connect now, admin shutdown, crash shutdown.
  "57P01",
  "57P02",
  "57P03",
]);

/**
 * Drizzle wraps driver errors in a DrizzleQueryError whose message carries the query
 * parameters. Unwrap it so callers see the driver error (and its SQLSTATE) and the parameters
 * never travel further.
 */
export function unwrapDriverError(error: unknown): unknown {
  if (error instanceof DrizzleQueryError && error.cause !== undefined && error.cause !== null) {
    return error.cause;
  }
  return error;
}

/** SQLSTATE (or driver code) of a database error, if any. */
export function sqlStateOf(error: unknown): string | undefined {
  const inner = unwrapDriverError(error);
  if (typeof inner !== "object" || inner === null) return undefined;
  const code = (inner as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

/** Whether an error raised by the driver means the database is unreachable. */
export function isConnectionError(error: unknown): boolean {
  const code = sqlStateOf(error);
  if (code === undefined) return false;
  return CONNECTION_ERROR_CODES.has(code) || code.startsWith("08");
}

/** Maps a driver error to DatabaseUnavailableError when it is a connection failure. */
export function toDataAccessError(error: unknown): unknown {
  if (error instanceof DatabaseUnavailableError) return error;
  const inner = unwrapDriverError(error);
  return isConnectionError(inner) ? new DatabaseUnavailableError({ cause: inner }) : inner;
}
