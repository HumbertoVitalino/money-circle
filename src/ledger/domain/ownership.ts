// Ledger domain, intent 261206 U3: "de quem é" an expense of a shared organizer and its
// confirmation (BR1, BR3, BR6.3, BR7.3, BR7.4). Pure functions. The value domain is in
// ownership-kinds.ts (ADR-014), re-exported here. decideConfirmation is the same table of cases
// as app.decide_confirmation and shareRule the same `case` as the share inputs query; the
// equivalence test (tests/integration/u3-ownership/equivalence.test.ts) runs both on every case.
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isUuid, ok, validation } from "@/shared-kernel/result";
import {
  type ConfirmationStatus,
  OWNERSHIP_KINDS,
  type Ownership,
  type OwnershipChoice,
} from "./ownership-kinds";

export * from "./ownership-kinds";

/** The field of the VALIDATION errors of "De quem é". */
export const OWNERSHIP_FIELD = "ownership";
/** The name shown for a membership that has ended (BR11.6 of the first delivery). */
export const FORMER_MEMBER = "ex-membro";

/** The default choice of the quick record in a shared organizer (BR1.1). */
export const SPLIT: OwnershipChoice = { ownership: "split", ownerMembershipId: null };

function isOwnership(value: unknown): value is Ownership {
  return typeof value === "string" && (OWNERSHIP_KINDS as readonly string[]).includes(value);
}

/**
 * BR1.1 to BR1.3, BR1.6: the choice a write may send. Pessoal has none (asking for one is
 * ownership.notAllowed); a shared organizer without a choice is Dividida. "Só de [nome]" names an
 * active membership of the organizer other than the author's (so with one active member there is
 * none); a stored choice sent again unchanged stays valid even after the named membership ended.
 * The database checks the same rule in the trigger (22023), this is the early answer.
 */
export function resolveOwnership(input: {
  organizerKind: "personal" | "shared";
  requested?: unknown;
  authorMembershipId: string;
  /** The organizer's active memberships; null when only the database checks them. */
  activeMembershipIds: readonly string[] | null;
  stored?: OwnershipChoice | null;
}): Result<OwnershipChoice | null> {
  const asked = input.requested ?? null;
  if (input.organizerKind !== "shared") {
    return asked === null ? ok(null) : validation(OWNERSHIP_FIELD, "ownership.notAllowed");
  }
  if (asked === null) return ok(SPLIT);
  if (typeof asked !== "object") return validation(OWNERSHIP_FIELD, "ownership.invalid");
  const { ownership, ownerMembershipId } = asked as Record<string, unknown>;
  if (!isOwnership(ownership)) return validation(OWNERSHIP_FIELD, "ownership.invalid");
  if (ownership !== "member") return ok({ ownership, ownerMembershipId: null });
  if (!isUuid(ownerMembershipId)) return validation(OWNERSHIP_FIELD, "ownership.memberInvalid");
  const unchanged =
    input.stored?.ownership === "member" && input.stored.ownerMembershipId === ownerMembershipId;
  if (unchanged) return ok({ ownership, ownerMembershipId });
  if (
    ownerMembershipId === input.authorMembershipId ||
    (input.activeMembershipIds !== null && !input.activeMembershipIds.includes(ownerMembershipId))
  ) {
    return validation(OWNERSHIP_FIELD, "ownership.memberInvalid");
  }
  return ok({ ownership, ownerMembershipId });
}

export interface MemberName {
  membershipId: string;
  name: string;
}

export interface OwnershipOption {
  /** Stable key of the option, for the radio value and the test ids. */
  key: string;
  label: string;
  choice: OwnershipChoice;
  /** The person the expense becomes 100% of, when it is not the viewer; else null. */
  name: string | null;
  /** "Só de [nome]" naming another member: she must confirm (BR2.1). */
  asksConfirmation: boolean;
}

const keyOf = (choice: OwnershipChoice) =>
  choice.ownership === "member" ? `member:${choice.ownerMembershipId}` : choice.ownership;

/**
 * BR1.4, BR1.6: the options seen by whoever writes. For the author: Dividida, Só minha (author)
 * and Só de [each other active member] (member). For another member: Dividida, Só de [author]
 * (author), Só minha (member with her own membership) and Só de [each other active member]. The
 * author's name is "ex-membro" once she left.
 */
export function ownershipOptions(input: {
  viewerMembershipId: string;
  author: MemberName | null;
  activeMembers: readonly MemberName[];
}): OwnershipOption[] {
  const authorId = input.author?.membershipId ?? null;
  const options: OwnershipOption[] = [
    { key: "split", label: "Dividida", choice: SPLIT, name: null, asksConfirmation: false },
  ];
  const author: OwnershipChoice = { ownership: "author", ownerMembershipId: null };
  const others = input.activeMembers.filter(
    (m) => m.membershipId !== authorId && m.membershipId !== input.viewerMembershipId,
  );
  if (input.viewerMembershipId === authorId) {
    options.push({
      key: "author",
      label: "Só minha",
      choice: author,
      name: null,
      asksConfirmation: false,
    });
  } else {
    const authorName = input.author?.name ?? FORMER_MEMBER;
    options.push({
      key: "author",
      label: `Só de ${authorName}`,
      choice: author,
      name: authorName,
      asksConfirmation: false,
    });
    const mine: OwnershipChoice = {
      ownership: "member",
      ownerMembershipId: input.viewerMembershipId,
    };
    // BR3.3 (b): naming herself, the viewer needs no confirmation.
    options.push({
      key: keyOf(mine),
      label: "Só minha",
      choice: mine,
      name: null,
      asksConfirmation: false,
    });
  }
  for (const member of others) {
    const choice: OwnershipChoice = { ownership: "member", ownerMembershipId: member.membershipId };
    options.push({
      key: keyOf(choice),
      label: `Só de ${member.name}`,
      choice,
      name: member.name,
      asksConfirmation: true,
    });
  }
  return options;
}

/** The key of a stored or chosen value among the options of ownershipOptions. */
export function optionKey(choice: OwnershipChoice): string {
  return keyOf(choice);
}

/** The tuple of app.decide_confirmation (contract 12). */
export interface ConfirmationInput {
  oldOwnership: Ownership | null;
  oldOwner: string | null;
  oldStatus: ConfirmationStatus | null;
  oldAnsweredAt: string | null;
  newOwnership: Ownership | null;
  newOwner: string | null;
  /** A reopen column changed: amount, date (or the series' and purchase's schedule). */
  reopened: boolean;
  /** The writer's active membership in the organizer, or null. */
  writer: string | null;
  /** The named membership is active. */
  namedActive: boolean;
  now: string;
}

export interface ConfirmationOutcome {
  status: ConfirmationStatus | null;
  answeredAt: string | null;
}

/**
 * BR2.1, BR3.1 to BR3.6: the confirmation a write leaves, exactly as app.decide_confirmation.
 * Not "Só de [nome]": none. Becomes "Só de [nome]" or names another membership: confirmed when
 * the writer names herself, refused when the named membership has ended, else pending. The same
 * named membership: unchanged without a reopen, or when the named person writes; reopened by
 * someone else: pending, or refused when the named membership has ended.
 */
export function decideConfirmation(input: ConfirmationInput): ConfirmationOutcome {
  if (input.newOwnership !== "member") return { status: null, answeredAt: null };
  if (input.oldOwnership !== "member" || input.oldOwner !== input.newOwner) {
    if (input.writer !== null && input.writer === input.newOwner) {
      return { status: "confirmed", answeredAt: input.now };
    }
    if (!input.namedActive) return { status: "refused", answeredAt: input.now };
    return { status: "pending", answeredAt: null };
  }
  if (!input.reopened) return { status: input.oldStatus, answeredAt: input.oldAnsweredAt };
  if (input.writer !== null && input.writer === input.newOwner) {
    return { status: input.oldStatus, answeredAt: input.oldAnsweredAt };
  }
  if (!input.namedActive) return { status: "refused", answeredAt: input.now };
  return { status: "pending", answeredAt: null };
}

/**
 * BR3.4: whether the edit screen warns "[nome] vai precisar confirmar este gasto de novo.": a
 * confirmed "Só de [nome]" kept on the same person while someone else changes the amount or the
 * date.
 */
export function needsReconfirm(input: {
  stored: {
    ownership: Ownership | null;
    ownerMembershipId: string | null;
    confirmationStatus: ConfirmationStatus | null;
  };
  next: OwnershipChoice | null;
  reopened: boolean;
  writer: string;
}): boolean {
  const { stored, next } = input;
  return (
    stored.ownership === "member" &&
    stored.confirmationStatus === "confirmed" &&
    next?.ownership === "member" &&
    next.ownerMembershipId === stored.ownerMembershipId &&
    input.reopened &&
    input.writer !== stored.ownerMembershipId
  );
}

export type ShareRule = "full" | "split" | "zero";

/**
 * BR7.4: the viewer's part of an expense. full: Pessoal, her own "Só minha" (author) or "Só de
 * [ela]" confirmed; split: Dividida (U4 applies the quota of the month); zero otherwise.
 */
export function shareRule(input: {
  organizerKind: "personal" | "shared";
  ownership: Ownership | null;
  authorMembershipId: string;
  ownerMembershipId: string | null;
  confirmationStatus: ConfirmationStatus | null;
  viewerMembershipId: string;
}): ShareRule {
  if (input.organizerKind === "personal") return "full";
  if (input.ownership === "split") return "split";
  if (input.ownership === "author" && input.authorMembershipId === input.viewerMembershipId) {
    return "full";
  }
  if (
    input.ownership === "member" &&
    input.ownerMembershipId === input.viewerMembershipId &&
    input.confirmationStatus === "confirmed"
  ) {
    return "full";
  }
  return "zero";
}

/**
 * BR7.3, BR6.3: the text mark of a row in the month list, from the viewer's point of view; null
 * for Dividida and Pessoal. `nameOf` answers the display name of an active membership, null once
 * it has ended ("ex-membro").
 */
export function rowMark(input: {
  viewerMembershipId: string | null;
  ownership: Ownership | null;
  authorMembershipId: string;
  ownerMembershipId: string | null;
  confirmationStatus: ConfirmationStatus | null;
  ownerEnded: boolean;
  nameOf: (membershipId: string) => string | null;
}): string | null {
  const name = (id: string | null) => (id ? input.nameOf(id) : null) ?? FORMER_MEMBER;
  switch (input.ownership) {
    case "author":
      return `Só de ${name(input.authorMembershipId)}`;
    case "member":
      if (input.confirmationStatus === "pending") {
        return input.ownerMembershipId === input.viewerMembershipId
          ? "aguardando sua confirmação"
          : `aguardando confirmação de ${name(input.ownerMembershipId)}`;
      }
      if (input.confirmationStatus === "refused") {
        return input.ownerEnded
          ? "recusado: ex-membro saiu do organizador"
          : `recusado por ${name(input.ownerMembershipId)}`;
      }
      return `Só de ${name(input.ownerMembershipId)}`;
    default:
      return null;
  }
}

/** The sentence under "Só de [nome]" when it is chosen (BR9.1). */
export function confirmationSentence(name: string): string {
  return `${name} precisa confirmar este gasto. Até lá ele não desconta de ninguém.`;
}

/** The warning of BR3.4. */
export function reconfirmSentence(name: string): string {
  return `${name} vai precisar confirmar este gasto de novo.`;
}
