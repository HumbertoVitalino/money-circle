// Account infrastructure: Card repository over `app.card`, inside the person's transaction (RLS:
// only the owner reads, creates and changes her cards; nobody deletes one directly). Cards are
// archived, never deleted, except on account deletion through the restricted function
// app.delete_my_cards_on_account_deletion (BR16.2, BR16.3, BR18.2, NFR3.18, NFR3.22).
import { asc, eq, sql } from "drizzle-orm";
import type { PersonTx } from "@/platform/db/person-transaction";
import { card } from "@/platform/db/schema";

export interface CardRecord {
  cardId: string;
  name: string;
  closingDay: number;
  archivedAt: Date | null;
  createdAt: Date;
}

export interface CardRepository {
  insert(input: {
    cardId: string;
    personId: string;
    name: string;
    closingDay: number;
  }): Promise<CardRecord>;
  /** Every card of the person, archived ones included, oldest first. */
  listMine(personId: string): Promise<CardRecord[]>;
  /** The card, or null when it does not exist or is not the caller's (RLS). */
  findById(cardId: string): Promise<CardRecord | null>;
  /** Each change answers the card, or null when it is not the caller's. */
  rename(cardId: string, name: string): Promise<CardRecord | null>;
  changeClosingDay(cardId: string, closingDay: number): Promise<CardRecord | null>;
  archive(cardId: string, at: Date): Promise<CardRecord | null>;
  restore(cardId: string): Promise<CardRecord | null>;
  /** BR18.2: the caller's own cards, only inside the account deletion; answers how many. */
  deleteMineOnAccountDeletion(): Promise<number>;
  /** The person of the transaction (auth.uid()), so the reaction checks it is her own account. */
  callerPersonId(): Promise<string | null>;
}

const columns = {
  cardId: card.id,
  name: card.name,
  closingDay: card.closingDay,
  archivedAt: card.archivedAt,
  createdAt: card.createdAt,
};

export function createCardRepository(tx: PersonTx): CardRepository {
  async function change(
    cardId: string,
    values: Partial<Pick<typeof card.$inferInsert, "name" | "closingDay" | "archivedAt">>,
  ): Promise<CardRecord | null> {
    const rows = await tx.update(card).set(values).where(eq(card.id, cardId)).returning(columns);
    return rows[0] ?? null;
  }

  return {
    async insert({ cardId, personId, name, closingDay }) {
      const rows = await tx
        .insert(card)
        .values({ id: cardId, personId, name, closingDay })
        .returning(columns);
      const row = rows[0];
      if (!row) throw new Error("card insert returned no row");
      return row;
    },

    async listMine(personId) {
      return tx
        .select(columns)
        .from(card)
        .where(eq(card.personId, personId))
        .orderBy(asc(card.createdAt), asc(card.id));
    },

    async findById(cardId) {
      const rows = await tx.select(columns).from(card).where(eq(card.id, cardId)).limit(1);
      return rows[0] ?? null;
    },

    rename: (cardId, name) => change(cardId, { name }),
    changeClosingDay: (cardId, closingDay) => change(cardId, { closingDay }),
    archive: (cardId, at) => change(cardId, { archivedAt: at }),
    restore: (cardId) => change(cardId, { archivedAt: null }),

    async deleteMineOnAccountDeletion() {
      const rows = await tx.execute<{ count: number }>(
        sql`select app.delete_my_cards_on_account_deletion() as count`,
      );
      return Number(rows[0]?.count ?? 0);
    },

    async callerPersonId() {
      const rows = await tx.execute<{ caller: string | null }>(sql`select auth.uid() as caller`);
      return rows[0]?.caller ?? null;
    },
  };
}
