// Cards domain, intent 261206 U5 (BR6.1, BR6.2; NFR2.31, NFR3.35): the guest's share of an
// invoice. The same rule as private.card_guest_share, in TypeScript for the in-memory doubles
// (NFR8.11) and for the equivalence tests:
//   1. a purchase of an organizer where the guest is not a member in the month (active, or exited
//      in or after the invoice month) is not hers;
//   2. her own Pessoal is hers whole; another person's Pessoal is not hers;
//   3. in a shared organizer without the owner as an active member, what she launched is hers
//      whole ("A. Inteira para Ana", BR6.1 revised 2026-12-09);
//   4. otherwise the rule of app.my_share_inputs: Dividida enters through the Divisão of the
//      organizer; "Só minha" of hers and "Só de [ela]" confirmed are hers whole; the rest is not.
// The Dividida purchases of each organizer are summed and split once by the month's Divisão
// (splitByShares, the same floor and leftover order as private.split_cents_by_shares).
import { distributeInOrder } from "@/shared-kernel/money";

export type GuestRule = "full" | "split" | "zero";

/** A purchase of the card in the invoice month, with what the rule needs to know about it. */
export interface GuestShareItem {
  organizerId: string;
  organizerKind: "personal" | "shared";
  amountCents: number;
  ownership: "split" | "author" | "member" | null;
  confirmationStatus: "pending" | "confirmed" | "refused" | null;
  /** The guest is an active member, or her exit month is the invoice month or later (BR3.5). */
  guestInOrganizer: boolean;
  /** A personal organizer whose owner is the guest. */
  guestPersonal: boolean;
  /** The card owner is an active member of the organizer. */
  ownerActiveInOrganizer: boolean;
  /** The author's membership is one of the guest's (active or ended) in the organizer. */
  authorIsGuest: boolean;
  /** The named membership ("Só de [nome]") is one of the guest's. */
  namedIsGuest: boolean;
}

/** BR6.1: the rule of one purchase, in the order above. */
export function guestRule(item: GuestShareItem): GuestRule {
  if (!item.guestInOrganizer) return "zero";
  if (item.organizerKind === "personal") return item.guestPersonal ? "full" : "zero";
  if (!item.ownerActiveInOrganizer && item.authorIsGuest) return "full";
  if (item.ownership === "split") return "split";
  if (item.ownership === "author" && item.authorIsGuest) return "full";
  if (item.ownership === "member" && item.confirmationStatus === "confirmed" && item.namedIsGuest) {
    return "full";
  }
  return "zero";
}

/** One member's weight in the Divisão of the month, with the order the leftover cents follow. */
export interface ShareWeight {
  membershipId: string;
  weight: number;
  rank: number;
}

/**
 * NFR3.35: `totalCents` split by the weights: floor of each part, then the leftover cents one by
 * one by rank, then by membershipId (as uuid order, which is the order of the lowercase text).
 * The parts add up to the total; all weights at zero give zero parts.
 */
export function splitByShares(
  totalCents: number,
  shares: readonly ShareWeight[],
): { membershipId: string; cents: number }[] {
  const ordered = [...shares].sort((a, b) =>
    a.rank !== b.rank
      ? a.rank - b.rank
      : a.membershipId < b.membershipId
        ? -1
        : a.membershipId > b.membershipId
          ? 1
          : 0,
  );
  const parts = distributeInOrder(
    totalCents,
    ordered.map((share) => share.weight),
    ordered.map((_, index) => index),
  );
  return ordered.map((share, index) => ({
    membershipId: share.membershipId,
    cents: parts[index]!,
  }));
}

/** A member of the month's Divisão, as private.month_split_core answers it. */
export interface SplitMemberShare {
  membershipId: string;
  shareCents: number | null;
  proportionBasisPoints: number | null;
  leftoverRank: number;
}

/** The Dividida subtotal of one shared organizer and its Divisão in the invoice month. */
export interface SplitSubtotal {
  organizerId: string;
  name: string;
  subtotalCents: number;
  splitStatus: string;
  splitTotalCents: number;
  members: SplitMemberShare[];
  activeMembers: number;
  /**
   * The guest's membership to take from the Divisão: in a frozen month her stored share (the
   * active membership first, else the ended one); otherwise only an active membership.
   */
  guestMembershipId: string | null;
  /** The reader is an active member, so the organizer may be named as waiting (BR6.2). */
  readerActive: boolean;
}

export interface GuestShareResult {
  shareCents: number;
  partial: boolean;
  waitingOrganizers: { organizerId: string; name: string }[];
}

function weightsOf(subtotal: SplitSubtotal): ShareWeight[] {
  return subtotal.members.map((member) => ({
    membershipId: member.membershipId,
    weight: (subtotal.splitTotalCents > 0 ? member.shareCents : member.proportionBasisPoints) ?? 0,
    rank: member.leftoverRank,
  }));
}

function guestPart(subtotal: SplitSubtotal): number {
  if (subtotal.guestMembershipId === null) return 0;
  const parts = splitByShares(subtotal.subtotalCents, weightsOf(subtotal));
  return parts.find((part) => part.membershipId === subtotal.guestMembershipId)?.cents ?? 0;
}

/**
 * BR6.1, BR6.2: the guest's share. `items` are every purchase of the card in the month;
 * `subtotals` the Dividida subtotal of each shared organizer whose Dividida purchases are "split"
 * for her (rule 4), in organizer order. Without a guest the share is zero.
 */
export function guestShare(
  hasGuest: boolean,
  items: readonly GuestShareItem[],
  subtotals: readonly SplitSubtotal[],
): GuestShareResult {
  if (!hasGuest) return { shareCents: 0, partial: false, waitingOrganizers: [] };
  let shareCents = items.reduce(
    (sum, item) => (guestRule(item) === "full" ? sum + item.amountCents : sum),
    0,
  );
  let partial = false;
  const waitingOrganizers: { organizerId: string; name: string }[] = [];
  for (const subtotal of subtotals) {
    if (subtotal.splitStatus === "frozen") {
      shareCents += guestPart(subtotal);
    } else if (subtotal.activeMembers < 2) {
      // As the no-split of U4: all of it for the one who is there, when that is her.
      if (subtotal.guestMembershipId !== null) shareCents += subtotal.subtotalCents;
    } else if (subtotal.splitStatus === "missing") {
      partial = true;
      if (subtotal.readerActive) {
        waitingOrganizers.push({ organizerId: subtotal.organizerId, name: subtotal.name });
      }
    } else {
      shareCents += guestPart(subtotal);
    }
  }
  return { shareCents, partial, waitingOrganizers };
}
