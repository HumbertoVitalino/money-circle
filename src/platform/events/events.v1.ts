// Contract 5 — the five V1 domain events (AsyncAPI copy in catalog.asyncapi.yaml).
// Events carry only identifiers: never a name, email or amount (NFR7).
import { randomUUID } from "node:crypto";

export interface EventEnvelopeV1<T extends string> {
  eventId: string; // UUID
  type: T;
  version: 1;
  occurredAt: string; // ISO 8601 date-time
}

/** Account (U1) → Organizers (U1) creates the personal space once (FR1.6). */
export interface AccountActivatedV1 extends EventEnvelopeV1<"AccountActivated"> {
  personId: string;
}

/** Organizers (U1 personal, U3 shared) → Categories (U1) creates the default list (FR3.1). */
export interface OrganizerCreatedV1 extends EventEnvelopeV1<"OrganizerCreated"> {
  organizerId: string;
  kind: "personal" | "shared";
}

/** Account (U7). */
export interface AccountDeletedV1 extends EventEnvelopeV1<"AccountDeleted"> {
  personId: string;
}

/** Organizers (U3). */
export interface MembershipEndedV1 extends EventEnvelopeV1<"MembershipEnded"> {
  organizerId: string;
  membershipId: string;
  reason: "left" | "removed" | "account-deleted";
}

/** Organizers (U3). */
export interface OrganizerDeletedV1 extends EventEnvelopeV1<"OrganizerDeleted"> {
  organizerId: string;
  reason: "deleted-by-owner" | "account-deleted";
}

export type DomainEventV1 =
  | AccountActivatedV1
  | OrganizerCreatedV1
  | AccountDeletedV1
  | MembershipEndedV1
  | OrganizerDeletedV1;

export type DomainEventType = DomainEventV1["type"];

export type EventOfType<T extends DomainEventType> = Extract<DomainEventV1, { type: T }>;

/** AsyncAPI channel address of each event. */
export const EVENT_ADDRESSES: Readonly<Record<DomainEventType, string>> = {
  AccountActivated: "account.activated.v1",
  OrganizerCreated: "organizers.organizer-created.v1",
  AccountDeleted: "account.deleted.v1",
  MembershipEnded: "organizers.membership-ended.v1",
  OrganizerDeleted: "organizers.organizer-deleted.v1",
};

export type EventPayload<T extends DomainEventType> = Omit<
  EventOfType<T>,
  keyof EventEnvelopeV1<T>
>;

/** Builds an event with a fresh envelope. */
export function createEvent<T extends DomainEventType>(
  type: T,
  payload: EventPayload<T>,
  now: () => Date = () => new Date(),
): EventOfType<T> {
  return {
    eventId: randomUUID(),
    type,
    version: 1,
    occurredAt: now().toISOString(),
    ...payload,
  } as EventOfType<T>;
}
