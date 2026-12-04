// In-process event bus (contract 5). Subscribers run in the order of their channel's
// `x-subscribers` list, inside the transaction of the action that published the event. A
// subscriber may publish another event, which runs in the same transaction before the next
// subscriber of the first event. Any failure propagates to the publisher, so the whole
// transaction is rolled back and nothing is left half done.
import type { DomainEventType, DomainEventV1, EventOfType } from "./events.v1";

export interface EventContext<Tx> {
  tx: Tx;
  /** Publishes a chained event in the same transaction. */
  publish(event: DomainEventV1): Promise<void>;
}

export type EventHandler<Tx, T extends DomainEventType = DomainEventType> = (
  event: EventOfType<T>,
  context: EventContext<Tx>,
) => Promise<void>;

export interface Subscription<Tx, T extends DomainEventType = DomainEventType> {
  channel: T;
  /** Name as written in `x-subscribers`, e.g. "Organizers (U1)". */
  subscriber: string;
  handle: EventHandler<Tx, T>;
}

/** Declares a subscription with the handler typed by its channel's event. */
export function subscribe<Tx, T extends DomainEventType>(
  channel: T,
  subscriber: string,
  handle: EventHandler<Tx, T>,
): Subscription<Tx> {
  return { channel, subscriber, handle: handle as unknown as EventHandler<Tx> };
}

export interface EventBus<Tx> {
  publish(tx: Tx, event: DomainEventV1): Promise<void>;
  subscribersOf(channel: DomainEventType): readonly string[];
}

/** Chains deeper than this are a defect (an event cycle), not a real flow. */
export const MAX_EVENT_CHAIN_DEPTH = 8;

export class EventChainTooDeepError extends Error {
  override readonly name = "EventChainTooDeepError";
  constructor() {
    super(`Event chain deeper than ${MAX_EVENT_CHAIN_DEPTH}`);
  }
}

export function createEventBus<Tx>(subscriptions: readonly Subscription<Tx>[]): EventBus<Tx> {
  const byChannel = new Map<DomainEventType, Subscription<Tx>[]>();
  for (const subscription of subscriptions) {
    const list = byChannel.get(subscription.channel) ?? [];
    list.push(subscription);
    byChannel.set(subscription.channel, list);
  }

  async function dispatch(tx: Tx, event: DomainEventV1, depth: number): Promise<void> {
    if (depth > MAX_EVENT_CHAIN_DEPTH) throw new EventChainTooDeepError();
    const context: EventContext<Tx> = {
      tx,
      publish: (chained) => dispatch(tx, chained, depth + 1),
    };
    for (const subscription of byChannel.get(event.type) ?? []) {
      // Sequential on purpose: order is part of the contract.
      await (subscription.handle as EventHandler<Tx>)(event, context);
    }
  }

  return {
    publish: (tx, event) => dispatch(tx, event, 0),
    subscribersOf: (channel) => (byChannel.get(channel) ?? []).map((s) => s.subscriber),
  };
}
