// Path 2 to the database, without a person (security-design §3): a single call to one of the
// `private.*` functions, as app_server, without assuming `authenticated`. app_server has no
// privilege on any application table, so this path cannot read or write anyone's data.
// Used only by the rate limiter, the health check, the request metrics and, since U3, the
// invitation preview before a session and the invitation sending counters.
import type postgres from "postgres";
import { getDatabase, type DatabaseHandle } from "./client";
import { toDataAccessError } from "./errors";

/** Answer of private.invitation_preview: never the invited email (BR10.4, BR10.6). */
export type InvitationPreviewResult =
  | { state: "valid"; organizerName: string; inviterName: string | null }
  | { state: "expired" | "not_found" };

export interface ServerFunctions {
  "private.check_attempt": {
    args: { action: string; keyHash: string; max: number; windowSeconds: number };
    result: boolean;
  };
  "private.is_blocked": {
    args: { action: string; keyHash: string; max: number; windowSeconds: number };
    result: boolean;
  };
  "private.record_failure": {
    args: { action: string; keyHash: string; windowSeconds: number };
    result: void;
  };
  "private.health": { args: Record<string, never>; result: boolean };
  "private.record_metric": {
    args: { route: string; outcome: string; durationMs: number };
    result: void;
  };
  "private.invitation_preview": {
    args: { tokenHash: string };
    result: InvitationPreviewResult;
  };
  "private.take_invite_quota": {
    args: { personKey: string; invitationKey: string };
    result: boolean;
  };
  /** U7 (BR21.10, security-design §5): HMAC of a recovery token hash accepted by verifyOtp. */
  "app.mark_recovery_link_used": { args: { tokenHashHmac: string }; result: void };
  "app.recovery_link_was_used": { args: { tokenHashHmac: string }; result: boolean };
}

export type ServerFunctionName = keyof ServerFunctions;

type Statement<F extends ServerFunctionName> = (
  client: postgres.Sql,
  args: ServerFunctions[F]["args"],
) => Promise<postgres.RowList<postgres.Row[]>>;

const STATEMENTS: { [F in ServerFunctionName]: Statement<F> } = {
  "private.check_attempt": (client, a) =>
    client`select private.check_attempt(${a.action}, ${a.keyHash}, ${a.max}::int, ${a.windowSeconds}::int) as result`,
  "private.is_blocked": (client, a) =>
    client`select private.is_blocked(${a.action}, ${a.keyHash}, ${a.max}::int, ${a.windowSeconds}::int) as result`,
  "private.record_failure": (client, a) =>
    client`select private.record_failure(${a.action}, ${a.keyHash}, ${a.windowSeconds}::int) as result`,
  "private.health": (client) => client`select private.health() as result`,
  "private.record_metric": (client, a) =>
    client`select private.record_metric(${a.route}, ${a.outcome}, ${Math.round(a.durationMs)}::int) as result`,
  "private.invitation_preview": (client, a) =>
    client`select private.invitation_preview(${a.tokenHash}) as result`,
  "private.take_invite_quota": (client, a) =>
    client`select private.take_invite_quota(${a.personKey}, ${a.invitationKey}) as result`,
  "app.mark_recovery_link_used": (client, a) =>
    client`select app.mark_recovery_link_used(${a.tokenHashHmac}) as result`,
  "app.recovery_link_was_used": (client, a) =>
    client`select app.recovery_link_was_used(${a.tokenHashHmac}) as result`,
};

/** The only functions this path may call. */
export const SERVER_FUNCTIONS = Object.freeze(
  Object.keys(STATEMENTS),
) as readonly ServerFunctionName[];

export class UnknownServerFunctionError extends Error {
  override readonly name = "UnknownServerFunctionError";
  constructor() {
    super("withServerCall only accepts the private.* functions of the allow-list");
  }
}

export interface ServerCallOptions {
  /** Injected in tests; defaults to the process-wide pool. */
  database?: Pick<DatabaseHandle, "client">;
}

export async function withServerCall<F extends ServerFunctionName>(
  fn: F,
  args: ServerFunctions[F]["args"],
  options: ServerCallOptions = {},
): Promise<ServerFunctions[F]["result"]> {
  if (!Object.hasOwn(STATEMENTS, fn)) throw new UnknownServerFunctionError();
  const statement = STATEMENTS[fn] as Statement<F>;
  const { client } = options.database ?? getDatabase();
  try {
    const rows = await statement(client, args);
    return rows[0]?.result as ServerFunctions[F]["result"];
  } catch (error) {
    throw toDataAccessError(error);
  }
}
