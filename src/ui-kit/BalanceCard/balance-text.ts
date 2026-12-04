// Texts of a balance (BR19.1, FR7.1): a negative balance shows the minus sign U+2212 before
// "R$", never only a color, and the screen reader hears "saldo negativo de …" (interaction-spec,
// BalanceCard). Formatted from integer cents by formatBRL (NFR5).
import { formatBRL } from "@/shared-kernel/format-brl";

/** "R$ 1.234,56", or "− R$ 50,00" when negative. */
export function formatBalance(cents: number): string {
  return cents < 0 ? `− ${formatBRL(-cents)}` : formatBRL(cents);
}

/** What the screen reader hears for the balance. */
export function balanceReading(cents: number): string {
  return cents < 0 ? `saldo negativo de ${formatBRL(-cents)}` : `saldo de ${formatBRL(cents)}`;
}
