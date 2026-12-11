// Account infrastructure: the marker of recovery links already spent (BR21.10, security-design
// §5). The provider answers the same error for a used, expired or replaced link, so the server
// keeps HMAC(token_hash) of every link accepted by verifyOtp, for 2 days, without person or email.
// Path 2 (withServerCall), outside any person transaction: there is no session yet.
import { createHmac } from "node:crypto";
import { withServerCall } from "@/platform/db/server-call";
import { hmacSecret } from "@/platform/rate-limit/keys";

export interface RecoveryLinkRepository {
  markUsed(tokenHash: string): Promise<void>;
  wasUsed(tokenHash: string): Promise<boolean>;
}

type Call = typeof withServerCall;

/** HMAC-SHA256 of the token hash with the server secret: 64 hex characters. */
export function recoveryTokenKey(tokenHash: string, secret: string = hmacSecret()): string {
  return createHmac("sha256", secret).update(`recovery:${tokenHash}`).digest("hex");
}

export function createRecoveryLinkRepository(
  options: { call?: Call; secret?: string } = {},
): RecoveryLinkRepository {
  const call = options.call ?? withServerCall;
  const key = (tokenHash: string) => recoveryTokenKey(tokenHash, options.secret);
  return {
    async markUsed(tokenHash) {
      await call("app.mark_recovery_link_used", { tokenHashHmac: key(tokenHash) });
    },
    async wasUsed(tokenHash) {
      return (await call("app.recovery_link_was_used", { tokenHashHmac: key(tokenHash) })) === true;
    },
  };
}
