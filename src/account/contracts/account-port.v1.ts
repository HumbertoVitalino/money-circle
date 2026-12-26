// account/contracts/account-port.v1.ts — owner: Account
import type { Result } from "@/shared-kernel/contracts/result.v1";

export type PersonId = string; // UUID

export interface CurrentPersonV1 {
  personId: PersonId;
  displayName: string;
  verifiedEmail: string; // never logged (NFR13)
}

/** Intent 261220 (FR1.2): "Com outra pessoa" or "Só para mim". */
export type UsageModeV1 = "shared" | "solo";

/** Intent 261220: what is stored about the first steps; the rest is derived from the data. */
export interface FirstStepsStateV1 {
  /** The answer to "Como você vai usar?"; null while she has not answered. */
  usageMode: UsageModeV1 | null;
  /** When she dismissed the card "Primeiros passos" (ISO 8601); null while she has not. */
  dismissedAt: string | null;
}

/**
 * Intent 261206, U5 (contract 4): listMyCards and getCardClosingDay moved to CardsPortV1, with
 * the cards; the V1 keeps exactly the operations of the V2.
 */
export interface AccountPortV1 {
  getCurrentPerson(): Promise<Result<CurrentPersonV1>>;
  /**
   * Intent 261206, U4 (BR2.1; additive, the V2 inherits it): when the caller chose "Fazer depois"
   * on the welcome, as ISO 8601; null while she has not. Since intent 261220 it is when she left
   * the guided steps, also by finishing them.
   */
  getWelcomeState(): Promise<Result<{ deferredAt: string | null }>>;
  /** Intent 261206, U4 (BR2.3): "Fazer depois"; only the first time is kept, never cleared. */
  deferWelcome(): Promise<Result<void>>;
  /** Intent 261220 (FR1.2, FR5.4; additive): the usage choice and the dismissal of the caller. */
  getFirstStepsState(): Promise<Result<FirstStepsStateV1>>;
  /** Intent 261220 (FR1.2, FR5.6): writes the choice; it may change. */
  setUsageMode(mode: UsageModeV1): Promise<Result<void>>;
  /** Intent 261220 (FR5.4): "Dispensar"; only the first time is kept, never cleared. */
  dismissFirstSteps(): Promise<Result<void>>;
}
