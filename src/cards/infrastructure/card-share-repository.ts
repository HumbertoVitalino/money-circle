// Cards infrastructure, intent 261206 U5: the share of a card (BR2.1 to BR2.5; NFR2.29, NFR2.36).
// Nothing writes app.card_share directly: the four restricted functions decide every transition
// in the database, the one-open-share index settles a race (NFR3.38), and their refusals are
// translated (NFR7.25). The invited person reads her invitations only through
// app.my_card_invites, and the owner reads who she may invite only through
// app.my_card_eligible_guests (never an email).
import { sql } from "drizzle-orm";
import type { PersonTx } from "@/platform/db/person-transaction";
import { cardsRefusalsTranslated } from "./cards-errors";

export interface CardInviteRow {
  cardId: string;
  cardName: string;
  ownerLabel: string;
}

export interface EligibleGuestRow {
  personId: string;
  displayName: string;
  organizerName: string;
}

export interface CardShareRepository {
  /** BR2.1, BR2.2: P0002 (NOT_FOUND) for an ineligible guest, 23505 (CONFLICT) when one is open. */
  invite(cardId: string, guestPersonId: string): Promise<string>;
  /** BR2.3: only the invited person; CONFLICT when already answered. */
  answer(cardId: string, accept: boolean): Promise<void>;
  /** BR2.4: only the owner, only an invitation still waiting. */
  cancel(cardId: string): Promise<void>;
  /** BR2.5: the owner stops sharing, or the guest leaves. */
  end(cardId: string): Promise<void>;
  /** NFR2.29: the caller's pending invitations, newest first. */
  myInvites(): Promise<CardInviteRow[]>;
  /** NFR2.36: only for the owner of the card; NOT_FOUND otherwise. */
  eligibleGuests(cardId: string): Promise<EligibleGuestRow[]>;
}

export function createCardShareRepository(tx: PersonTx): CardShareRepository {
  return {
    async invite(cardId, guestPersonId) {
      const rows = await cardsRefusalsTranslated(tx, (sp) =>
        sp.execute<{ share_id: string }>(
          sql`select app.invite_to_card(${cardId}::uuid, ${guestPersonId}::uuid) as share_id`,
        ),
      );
      const shareId = rows[0]?.share_id;
      if (!shareId) throw new Error("app.invite_to_card answered no share");
      return shareId;
    },

    async answer(cardId, accept) {
      await cardsRefusalsTranslated(tx, (sp) =>
        sp.execute(sql`select app.answer_card_invite(${cardId}::uuid, ${accept}::boolean)`),
      );
    },

    async cancel(cardId) {
      await cardsRefusalsTranslated(tx, (sp) =>
        sp.execute(sql`select app.cancel_card_invite(${cardId}::uuid)`),
      );
    },

    async end(cardId) {
      await cardsRefusalsTranslated(tx, (sp) =>
        sp.execute(sql`select app.end_card_share(${cardId}::uuid)`),
      );
    },

    async myInvites() {
      const rows = await tx.execute<{ card_id: string; card_name: string; owner_label: string }>(
        sql`select card_id, card_name, owner_label from app.my_card_invites()`,
      );
      return rows.map((row) => ({
        cardId: row.card_id,
        cardName: row.card_name,
        ownerLabel: row.owner_label,
      }));
    },

    async eligibleGuests(cardId) {
      const rows = await cardsRefusalsTranslated(tx, (sp) =>
        sp.execute<{ person_id: string; display_name: string; organizer_name: string }>(
          sql`select person_id, display_name, organizer_name
              from app.my_card_eligible_guests(${cardId}::uuid)`,
        ),
      );
      return rows.map((row) => ({
        personId: row.person_id,
        displayName: row.display_name,
        organizerName: row.organizer_name,
      }));
    },
  };
}
