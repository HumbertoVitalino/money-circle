// account/contracts/account-port.v1.ts — owner: Account
import type { Result } from "@/shared-kernel/contracts/result.v1";

export type PersonId = string; // UUID

export interface CurrentPersonV1 {
  personId: PersonId;
  displayName: string;
  verifiedEmail: string; // never logged (NFR13)
}

/**
 * Intent 261206, U5 (contract 4): listMyCards and getCardClosingDay moved to CardsPortV1, with
 * the cards; the V1 keeps exactly the operations of the V2.
 */
export interface AccountPortV1 {
  getCurrentPerson(): Promise<Result<CurrentPersonV1>>;
  /**
   * Intent 261206, U4 (BR2.1; additive, the V2 inherits it): when the caller chose "Fazer depois"
   * on the welcome, as ISO 8601; null while she has not.
   */
  getWelcomeState(): Promise<Result<{ deferredAt: string | null }>>;
  /** Intent 261206, U4 (BR2.3): "Fazer depois"; only the first time is kept, never cleared. */
  deferWelcome(): Promise<Result<void>>;
}
