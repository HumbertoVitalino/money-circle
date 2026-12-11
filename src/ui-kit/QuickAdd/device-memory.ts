// Work 261209-usability-quick-wins (FR3.2, FR6.2, NFR3): what the quick record remembers on this
// device, the organizer and the card of the last expense recorded with it. It lives only in the
// browser's localStorage (no data on the server, no migration). A missing localStorage (private
// mode, server render) or content that is not ours reads as nothing remembered and never throws.

export const QUICK_RECORD_KEY = "orcabeto.quick-record";

export interface LastRecord {
  /** The organizer of the last expense recorded on this device, or null. */
  organizerId: string | null;
  /** The card of that expense; null is "Sem cartão" (or nothing remembered). */
  cardId: string | null;
}

const NOTHING: LastRecord = { organizerId: null, cardId: null };

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // Some browsers throw on access when storage is blocked.
    return null;
  }
}

const idOrNull = (value: unknown): string | null =>
  typeof value === "string" && value.length > 0 && value.length <= 64 ? value : null;

export function readLastRecord(): LastRecord {
  const store = storage();
  if (!store) return NOTHING;
  try {
    const raw = store.getItem(QUICK_RECORD_KEY);
    if (!raw) return NOTHING;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return NOTHING;
    const record = parsed as Record<string, unknown>;
    return { organizerId: idOrNull(record.organizerId), cardId: idOrNull(record.cardId) };
  } catch {
    return NOTHING;
  }
}

export function rememberLastRecord(last: LastRecord): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(
      QUICK_RECORD_KEY,
      JSON.stringify({ organizerId: last.organizerId, cardId: last.cardId }),
    );
  } catch {
    // A full or blocked storage only means the next opening starts without the memory.
  }
}
