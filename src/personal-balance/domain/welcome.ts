// PersonalBalance domain (intent 261206, U4): when the welcome screen shows (BR2.1) and which
// empty state the balance block shows (BR2.4). The acceptance of the legal texts comes before both
// (BR2.2); the caller checks it first.

export interface WelcomeFacts {
  /** Any income source, open or ended. */
  hasAnySource: boolean;
  hasStartingWealth: boolean;
  /** When she chose "Fazer depois"; null while she has not. */
  welcomeDeferredAt: Date | null;
}

/** BR2.1: no source, no starting wealth and never "Fazer depois". */
export function shouldShowWelcome(facts: WelcomeFacts): boolean {
  return !facts.hasAnySource && !facts.hasStartingWealth && facts.welcomeDeferredAt === null;
}

/** BR2.4: "start" leads to the welcome, "wealth" to Perfil > Rendimentos; null shows the balance. */
export type BalanceEmptyState = "start" | "wealth" | null;

export function balanceEmptyState(
  facts: Omit<WelcomeFacts, "welcomeDeferredAt">,
): BalanceEmptyState {
  if (facts.hasStartingWealth) return null;
  return facts.hasAnySource ? "wealth" : "start";
}
