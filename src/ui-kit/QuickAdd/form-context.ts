// What the sections of "Mais opções" (contract 8, TransactionFormSectionV1) receive as `ctx` from
// the quick record (T4) and from the edit screen (T6). Typed by U4, which owns these sections.
// Work 261209-usability-quick-wins (FR1.1, FR6): the card recorded, told to `onRecorded`; the
// card is chosen in the chip of the quick record, no longer in a section.
import type { OwnershipChoice, OwnershipOption } from "@/ledger/domain/ownership";

/** Intent 261209 (FR4.1): the amount typed is the purchase's total or each installment's value. */
export type AmountMode = "total" | "installment";

export interface QuickAddCard {
  cardId: string;
  name: string;
  closingDay: number;
}

/**
 * Work 261209-usability-quick-wins (FR1.1): the card of a recorded expense, told to `onRecorded`
 * so the toast can name the invoice it went to; null without a card.
 */
export interface RecordedCard {
  cardId: string;
  /** "YYYY-MM": the invoice of the purchase, or of its first installment (BR3.3, BR17.2). */
  invoiceMonth: string;
  /** The number of installments, or null for a purchase without installments. */
  installmentCount: number | null;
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
  /**
   * Intent 261206, U5 (R-03): null is "Sem cartão". Work 261209-usability-quick-wins (FR6): the
   * card is chosen in the chip of the quick record, which also shows "Entra na fatura de [mês]";
   * "Parcelar no cartão" uses it (FR6.4).
   */
  cardId: string | null;
  setCardId: (value: string | null) => void;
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
  /**
   * Intent 261206, U7 (BR2.2): the id of the "Pago com" sentence that locks "De quem é" in Só
   * minha, or null when nothing locks it.
   */
  ownershipLockedBy?: string | null;
}

export function isRecordFormContext(value: unknown): value is RecordFormContext {
  return typeof value === "object" && value !== null && "setDescription" in value;
}
