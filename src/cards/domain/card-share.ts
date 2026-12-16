// Cards domain, intent 261206 U5 (BR2.1 to BR2.6): the states of a card share, the transitions
// the database allows, and what each reader sees of a share (CardV1.share.status). The database
// decides every transition (app.invite_to_card and the others); this module is the same rule in
// TypeScript for the in-memory doubles and for the screens.

export type CardShareStatus = "invited" | "active" | "refused" | "cancelled" | "ended";
export type CardShareEndReason =
  "owner-stopped" | "guest-left" | "no-shared-organizer" | "account-deleted";

/** BR2.2: at most one open share per card. */
export const OPEN_STATUSES: readonly CardShareStatus[] = ["invited", "active"];

export type CardShareEvent =
  | { kind: "accept" }
  | { kind: "refuse" }
  | { kind: "cancel" }
  | { kind: "end"; by: "owner" | "guest" }
  | { kind: "auto-end"; reason: "no-shared-organizer" | "account-deleted" };

export type Transition =
  | { ok: true; status: CardShareStatus; endReason: CardShareEndReason | null }
  | { ok: false; error: "not-found" | "conflict" };

export function isOpen(status: CardShareStatus): boolean {
  return OPEN_STATUSES.includes(status);
}

/**
 * BR2.3 to BR2.6: the next state, or the refusal the database gives. An answer to an invitation
 * that is no longer waiting is a conflict (it lost a race, NFR3.38); ending a share that is not
 * active is not found. Final states never change.
 */
export function transition(status: CardShareStatus, event: CardShareEvent): Transition {
  switch (event.kind) {
    case "accept":
    case "refuse":
      if (status !== "invited") return { ok: false, error: "conflict" };
      return { ok: true, status: event.kind === "accept" ? "active" : "refused", endReason: null };
    case "cancel":
      if (status === "active") return { ok: false, error: "conflict" };
      if (status !== "invited") return { ok: false, error: "not-found" };
      return { ok: true, status: "cancelled", endReason: null };
    case "end":
      if (status !== "active") return { ok: false, error: "not-found" };
      return {
        ok: true,
        status: "ended",
        endReason: event.by === "owner" ? "owner-stopped" : "guest-left",
      };
    case "auto-end":
      // BR2.6: an active share ends; an invitation still waiting is cancelled.
      if (status === "active") return { ok: true, status: "ended", endReason: event.reason };
      if (status === "invited") return { ok: true, status: "cancelled", endReason: null };
      return { ok: false, error: "not-found" };
  }
}

/**
 * What the reader sees (functional spec, "Mudanças nos contratos"): the owner sees her invitation
 * and her active share; the guest sees only the active share. Refused, cancelled and ended never
 * appear as a share of the card.
 */
export function visibleShareStatus(
  status: CardShareStatus,
  role: "owner" | "guest",
): "invited" | "active" | null {
  if (status === "active") return "active";
  if (status === "invited" && role === "owner") return "invited";
  return null;
}
