import { readFileSync } from "node:fs";
import {
  arrangeBalanceVolume,
  type BalanceVolume,
  dropBalanceVolume,
  REFERENCE_SIZE,
  type VolumeSize,
} from "./balance-volume";
import type { Sql, TestPerson } from "./db";
import { vacuumAnalyze } from "./income-split";

// Intent 261206, U5: loads the reference volume of Q1 of U5 (u5-cards/reference-volume.sql) on
// top of the volume of U4, for the measured person ("Rafa", the owner of the reference card), and
// deletes both afterwards (dropBalanceVolume also takes the cards, with their shares, payments
// and transfers, and Ana's Pessoal, which are rows of the volume's people).

const GENERATOR = new URL("../u5-cards/reference-volume.sql", import.meta.url);

export interface CardsVolumeSize {
  /** The purchases of each invoice month of the reference card (300; 600 for NFR1.56). */
  cardPurchases: number;
  /** The purchases of each month on each of the 1.000 background cards (50). */
  backgroundPurchases: number;
  /** The months of invoices of the reference card (36; 12 for NFR1.54). */
  months: number;
}

export const CARDS_REFERENCE_SIZE: CardsVolumeSize = {
  cardPurchases: 300,
  backgroundPurchases: 50,
  months: 36,
};

export interface CardsVolume extends BalanceVolume {
  /** "Cartão (referência)", closing day 25. */
  cardId: string;
  /** "Ana", the active guest of the card ("Membro 1" of the U4 volume). */
  guestId: string;
}

export async function arrangeCardsVolume(
  admin: Sql,
  person: TestPerson,
  size: CardsVolumeSize = CARDS_REFERENCE_SIZE,
  balanceSize: VolumeSize = REFERENCE_SIZE,
): Promise<CardsVolume> {
  const balance = await arrangeBalanceVolume(admin, person, balanceSize);
  const generator = readFileSync(GENERATOR, "utf8");
  await admin.begin(async (tx) => {
    const settings: Record<string, string> = {
      "reference.person_id": person.id,
      "reference.tag": balance.tag,
      "reference.month": balance.month,
      "reference.months": String(size.months),
      "reference.card_purchases": String(size.cardPurchases),
      "reference.background_purchases": String(size.backgroundPurchases),
      // NFR2.34 (3): the installment rows pass only with the mark of app.write_installments.
      "app.installments_write": "on",
    };
    for (const [key, value] of Object.entries(settings)) {
      await tx`select set_config(${key}, ${value}, true)`;
    }
    await tx.unsafe(generator);
  });
  await vacuumAnalyze(admin, [
    "app.transaction",
    "app.installment_purchase",
    "app.card",
    "app.card_share",
    "app.invoice_payment",
    "app.invoice_transfer",
    "app.organizer",
    "app.membership",
    "app.category",
  ]);
  const [card] = await admin<{ id: string; guest: string }[]>`
    select c.id, s.guest_person_id as guest from app.card c
    join app.card_share s on s.card_id = c.id and s.status = 'active'
    where c.person_id = ${person.id} and c.name = 'Cartão (referência)'`;
  if (!card) throw new Error("the reference card was not written");
  return { ...balance, cardId: card.id, guestId: card.guest };
}

export function dropCardsVolume(admin: Sql, volume: CardsVolume): Promise<void> {
  return dropBalanceVolume(admin, volume);
}
