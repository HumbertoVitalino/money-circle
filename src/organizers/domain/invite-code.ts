// Organizers domain: the code of the invitation link (NFR3.15). 256 bits from a cryptographic
// source, in base64url; only its SHA-256 is stored and compared. The code travels in the link,
// in a short-lived cookie and in the return address of the sign-up confirmation, never in a
// log. Server only (node:crypto).
import { createHash, randomBytes } from "node:crypto";

export const INVITE_CODE_BYTES = 32;
/** 32 bytes in base64url, without padding. */
const INVITE_CODE = /^[A-Za-z0-9_-]{43}$/;

export function generateInviteCode(random: (size: number) => Buffer = randomBytes): string {
  return random(INVITE_CODE_BYTES).toString("base64url");
}

export function hashInviteCode(code: string): string {
  return createHash("sha256").update(code, "utf8").digest("hex");
}

/** Whether a value has the shape of a code; anything else is treated as an unknown code. */
export function isInviteCode(value: unknown): value is string {
  return typeof value === "string" && INVITE_CODE.test(value);
}
