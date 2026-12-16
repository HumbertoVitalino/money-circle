// Cards infrastructure, intent 261206 U5: Card repository over `app.card`, moved from Account
// (BR1.1 to BR1.5). Inside the person's transaction: only the owner creates and changes her cards
// (RLS); the owner and the guest of an active share read a card (card_select, NFR2.30), so
// canUseCard and getClosingDay are answered by the RLS itself (NFR2.38). The list is one call of
// app.my_cards, with the current invoice's total and status in the same read (NFR1.48). Cards are
// archived, never deleted, except by app.cards_on_account_deleted (NFR2.35, BR8.2). The reactions
// to MembershipEnded and AccountDeleted call their restricted functions here, untranslated: any
// failure undoes the whole exit or deletion (NFR3.39, NFR3.40).
import { and, eq, isNull, sql } from "drizzle-orm";
import type { PersonTx } from "@/platform/db/person-transaction";
import { card } from "@/platform/db/schema";
import { centsFromDb } from "@/shared-kernel/money";
import { cardsRefusalsTranslated } from "./cards-errors";

export interface CardRecord {
  cardId: string;
  name: string;
  closingDay: number;
  archivedAt: Date | null;
}

/** A row of app.my_cards (NFR1.48). */
export interface MyCardRow {
  cardId: string;
  name: string;
  closingDay: number;
  archived: boolean;
  role: "owner" | "guest";
  shareStatus: "invited" | "active" | null;
  /** The other person's name as the caller sees her in a shared organizer; null without one. */
  partnerLabel: string | null;
  invoiceMonth: string;
  invoiceTotalCents: number;
  invoiceStatus: "open" | "partially-paid" | "paid";
}

/** A sum read from the database outside the safe integer range (NFR3.24). */
export class CardSumOverflowError extends Error {
  override readonly name = "CardSumOverflowError";
  constructor() {
    super("app.my_cards answered a sum outside the safe integer range");
  }
}

export interface CardRepository {
  insert(input: {
    cardId: string;
    personId: string;
    name: string;
    closingDay: number;
  }): Promise<CardRecord>;
  /** Each change answers the card, or null when it is not the caller's (RLS). */
  update(cardId: string, input: { name: string; closingDay: number }): Promise<CardRecord | null>;
  archive(cardId: string, at: Date): Promise<CardRecord | null>;
  restore(cardId: string): Promise<CardRecord | null>;
  /** F1, NFR1.48: the own cards and the active shares, archived last; one call. */
  myCards(): Promise<MyCardRow[]>;
  /**
   * NFR2.38: the closing day of a card the caller uses (the owner, or the guest of an active
   * share) and that is not archived; null otherwise. Read through the RLS of app.card.
   */
  closingDayOf(cardId: string): Promise<number | null>;
  /** NFR2.35: app.cards_on_membership_ended, in the transaction of the exit. */
  onMembershipEnded(membershipId: string): Promise<number>;
  /** NFR2.35, BR8.2: app.cards_on_account_deleted, in the transaction of the deletion. */
  onAccountDeleted(): Promise<number>;
  /** The person of the transaction (auth.uid()), so a reaction checks it is her own account. */
  callerPersonId(): Promise<string | null>;
}

const columns = {
  cardId: card.id,
  name: card.name,
  closingDay: card.closingDay,
  archivedAt: card.archivedAt,
};

interface RawMyCardRow extends Record<string, unknown> {
  card_id: string;
  name: string;
  closing_day: number;
  archived: boolean;
  role: MyCardRow["role"];
  share_status: MyCardRow["shareStatus"];
  partner_label: string | null;
  invoice_month: string;
  invoice_total_cents: string;
  invoice_status: MyCardRow["invoiceStatus"];
}

export function createCardRepository(tx: PersonTx): CardRepository {
  async function change(
    cardId: string,
    values: Partial<Pick<typeof card.$inferInsert, "name" | "closingDay" | "archivedAt">>,
  ): Promise<CardRecord | null> {
    const rows = await cardsRefusalsTranslated(tx, (sp) =>
      sp.update(card).set(values).where(eq(card.id, cardId)).returning(columns),
    );
    return rows[0] ?? null;
  }

  return {
    async insert({ cardId, personId, name, closingDay }) {
      const rows = await cardsRefusalsTranslated(tx, (sp) =>
        sp.insert(card).values({ id: cardId, personId, name, closingDay }).returning(columns),
      );
      const row = rows[0];
      if (!row) throw new Error("card insert returned no row");
      return row;
    },

    update: (cardId, { name, closingDay }) => change(cardId, { name, closingDay }),
    archive: (cardId, at) => change(cardId, { archivedAt: at }),
    restore: (cardId) => change(cardId, { archivedAt: null }),

    async myCards() {
      const rows = await tx.execute<RawMyCardRow>(sql`
        select card_id, name, closing_day, archived, role, share_status, partner_label,
               invoice_month, invoice_total_cents::text as invoice_total_cents, invoice_status
        from app.my_cards()`);
      return rows.map((row) => {
        const total = centsFromDb(row.invoice_total_cents);
        if (!total.ok) throw new CardSumOverflowError();
        return {
          cardId: row.card_id,
          name: row.name,
          closingDay: Number(row.closing_day),
          archived: row.archived,
          role: row.role,
          shareStatus: row.share_status,
          partnerLabel: row.partner_label,
          invoiceMonth: row.invoice_month,
          invoiceTotalCents: total.cents,
          invoiceStatus: row.invoice_status,
        };
      });
    },

    async closingDayOf(cardId) {
      const rows = await tx
        .select({ closingDay: card.closingDay })
        .from(card)
        .where(and(eq(card.id, cardId), isNull(card.archivedAt)))
        .limit(1);
      return rows[0]?.closingDay ?? null;
    },

    async onMembershipEnded(membershipId) {
      const rows = await tx.execute<{ count: number }>(
        sql`select app.cards_on_membership_ended(${membershipId}::uuid) as count`,
      );
      return Number(rows[0]?.count ?? 0);
    },

    async onAccountDeleted() {
      const rows = await tx.execute<{ count: number }>(
        sql`select app.cards_on_account_deleted() as count`,
      );
      return Number(rows[0]?.count ?? 0);
    },

    async callerPersonId() {
      const rows = await tx.execute<{ caller: string | null }>(sql`select auth.uid() as caller`);
      return rows[0]?.caller ?? null;
    },
  };
}
