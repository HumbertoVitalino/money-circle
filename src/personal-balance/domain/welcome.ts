// PersonalBalance domain (intent 261206, U4): which empty state the balance block shows (BR2.4).
// Intent 261220: when the first steps open by themselves is now a rule of src/onboarding, in place
// of the welcome screen of BR2.1.

export interface BalanceStartFacts {
  /** Any income source, open or ended. */
  hasAnySource: boolean;
  hasStartingWealth: boolean;
}

/** BR2.4: "start" leads to the first steps, "wealth" to Perfil > Rendimentos; null shows the balance. */
export type BalanceEmptyState = "start" | "wealth" | null;

export function balanceEmptyState(facts: BalanceStartFacts): BalanceEmptyState {
  if (facts.hasStartingWealth) return null;
  return facts.hasAnySource ? "wealth" : "start";
}
