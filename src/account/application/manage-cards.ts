// Account application: the cards screen (T9, F6). The person lists, creates, renames and changes
// the closing day of her cards, and archives or restores them (BR16.1–BR16.3). Only she sees
// them: every read and change runs under her own Row Level Security, and a card of someone else
// answers NOT_FOUND. A closing day change only applies to new purchases (BR16.3).
import { validateCardName, validateClosingDay } from "@/account/domain/card";
import type { CardRecord, CardRepository } from "@/account/infrastructure/card-repository";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isUuid, notFound, ok } from "@/shared-kernel/result";
import { randomUUID } from "node:crypto";

export interface CardItem {
  cardId: string;
  name: string;
  closingDay: number;
  archived: boolean;
}

export interface CardDeps {
  personId: string;
  cards: CardRepository;
  now?: () => Date;
  newId?: () => string;
}

function toItem(card: CardRecord): CardItem {
  return {
    cardId: card.cardId,
    name: card.name,
    closingDay: card.closingDay,
    archived: card.archivedAt !== null,
  };
}

const cardNotFound = () => notFound<never>("card.not_found");

/** F6.1: the active cards first, then the archived ones, each in creation order. */
export async function listCards(deps: CardDeps): Promise<Result<CardItem[]>> {
  const cards = (await deps.cards.listMine(deps.personId)).map(toItem);
  return ok([...cards.filter((c) => !c.archived), ...cards.filter((c) => c.archived)]);
}

/** F6.2, BR16.1: "Cadastrar cartão". */
export async function createCard(
  input: { name: string; closingDay: number },
  deps: CardDeps,
): Promise<Result<CardItem>> {
  const name = validateCardName(input.name);
  if (!name.ok) return name;
  const closingDay = validateClosingDay(input.closingDay);
  if (!closingDay.ok) return closingDay;
  const card = await deps.cards.insert({
    cardId: (deps.newId ?? randomUUID)(),
    personId: deps.personId,
    name: name.value,
    closingDay: closingDay.value,
  });
  return ok(toItem(card));
}

/** F6.2, BR16.1: a new name and closing day for one of her cards. */
export async function updateCard(
  input: { cardId: string; name: string; closingDay: number },
  deps: CardDeps,
): Promise<Result<CardItem>> {
  if (!isUuid(input.cardId)) return cardNotFound();
  const name = validateCardName(input.name);
  if (!name.ok) return name;
  const closingDay = validateClosingDay(input.closingDay);
  if (!closingDay.ok) return closingDay;
  const renamed = await deps.cards.rename(input.cardId, name.value);
  if (!renamed) return cardNotFound();
  const changed =
    renamed.closingDay === closingDay.value
      ? renamed
      : await deps.cards.changeClosingDay(input.cardId, closingDay.value);
  return changed ? ok(toItem(changed)) : cardNotFound();
}

/** F6.2, BR16.3: archived cards leave the installment options and stay in their purchases. */
export async function archiveCard(
  input: { cardId: string },
  deps: CardDeps,
): Promise<Result<CardItem>> {
  if (!isUuid(input.cardId)) return cardNotFound();
  const card = await deps.cards.archive(input.cardId, (deps.now ?? (() => new Date()))());
  return card ? ok(toItem(card)) : cardNotFound();
}

/** F6.2, BR16.3: back to the installment options. */
export async function restoreCard(
  input: { cardId: string },
  deps: CardDeps,
): Promise<Result<CardItem>> {
  if (!isUuid(input.cardId)) return cardNotFound();
  const card = await deps.cards.restore(input.cardId);
  return card ? ok(toItem(card)) : cardNotFound();
}
