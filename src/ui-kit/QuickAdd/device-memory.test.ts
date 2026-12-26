// @vitest-environment jsdom
// Work 261209-usability-quick-wins (FR3.2, FR6.2, NFR3): the memory of the quick record on the
// device.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QUICK_RECORD_KEY, readLastRecord, rememberLastRecord } from "./device-memory";

const CASA = "00000000-0000-4000-8000-0000000000ca";
const NUBANK = "00000000-0000-4000-8000-0000000000cc";

describe("device memory of the quick record", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("reads nothing before the first record", () => {
    expect(readLastRecord()).toEqual({ organizerId: null, cardId: null });
  });

  it("remembers the organizer and the card of the last record", () => {
    rememberLastRecord({ organizerId: CASA, cardId: NUBANK });
    expect(readLastRecord()).toEqual({ organizerId: CASA, cardId: NUBANK });
    // "Sem cartão" is remembered too (FR6.2).
    rememberLastRecord({ organizerId: CASA, cardId: null });
    expect(readLastRecord()).toEqual({ organizerId: CASA, cardId: null });
  });

  it.each([
    ["not JSON", "{oops"],
    ["not an object", "42"],
    ["null", "null"],
    ["wrong types", JSON.stringify({ organizerId: 7, cardId: ["x"] })],
  ])("tolerates invalid content (%s) and reads nothing", (_, raw) => {
    window.localStorage.setItem(QUICK_RECORD_KEY, raw);
    expect(readLastRecord()).toEqual({ organizerId: null, cardId: null });
  });

  it("never throws when the storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    expect(() => rememberLastRecord({ organizerId: CASA, cardId: NUBANK })).not.toThrow();
    expect(readLastRecord()).toEqual({ organizerId: null, cardId: null });
  });
});
