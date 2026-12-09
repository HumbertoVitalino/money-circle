// What the sections of "Mais opções" (contract 8, TransactionFormSectionV1) receive as `ctx` from
// the quick record (T4) and from the edit screen (T6). Typed by U4, which owns these sections.
import type { OwnershipChoice, OwnershipOption } from "@/ledger/domain/ownership";

/** Intent 261209 (FR4.1): the amount typed is the purchase's total or each installment's value. */
export type AmountMode = "total" | "installment";

export interface QuickAddCard {
  cardId: string;
  name: string;
  closingDay: number;
}

export interface RecordFormContext {
  mode: "create" | "edit";
  kind: "expense" | "income";
  description: string;
  setDescription: (value: string) => void;
  recurring: boolean;
  setRecurring: (value: boolean) => void;
  installments: boolean;
  setInstallments: (value: boolean) => void;
  cards: QuickAddCard[];
  cardId: string | null;
  setCardId: (value: string) => void;
  installmentCount: number;
  setInstallmentCount: (value: number) => void;
  /** The text of BR17.4, or null while the amount or the card is missing. */
  preview: string | null;
  /**
   * Intent 261209 (FR4.1): what the amount field means in an installment purchase, the total
   * ("Valor total", the default) or the value of each installment ("Valor da parcela").
   */
  amountMode: AmountMode;
  setAmountMode: (mode: AmountMode) => void;
  /** FR4.2: "Total: R$ 300,00" in "Valor da parcela", or null. */
  totalText: string | null;
  /** BR17.5: opens the card sheet on top of the form. */
  addCard: () => void;
  /**
   * Intent 261206, U3: read by the "ownership" section (OwnershipFormContext), which replaces the
   * "split-mode" section of U6.
   */
  ownershipOptions: readonly OwnershipOption[];
  ownership: OwnershipChoice;
  setOwnership: (choice: OwnershipChoice) => void;
}

export function isRecordFormContext(value: unknown): value is RecordFormContext {
  return typeof value === "object" && value !== null && "setDescription" in value;
}
