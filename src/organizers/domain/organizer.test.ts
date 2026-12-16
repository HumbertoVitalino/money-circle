import { describe, expect, it } from "vitest";
import { PERSONAL_ORGANIZER_NAME, pickLastUsedOrganizer } from "./organizer";

describe("BR2.4 default organizer of the quick record", () => {
  it("is the personal organizer before anything was used", () => {
    expect(
      pickLastUsedOrganizer([
        { organizerId: "shared", organizerKind: "shared", lastUsedAt: null },
        { organizerId: "personal", organizerKind: "personal", lastUsedAt: null },
      ]),
    ).toBe("personal");
  });

  it("is the most recently used organizer", () => {
    expect(
      pickLastUsedOrganizer([
        { organizerId: "personal", organizerKind: "personal", lastUsedAt: new Date(1_000) },
        { organizerId: "casa", organizerKind: "shared", lastUsedAt: new Date(2_000) },
        { organizerId: "viagem", organizerKind: "shared", lastUsedAt: null },
      ]),
    ).toBe("casa");
  });

  it("is null without active memberships", () => {
    expect(pickLastUsedOrganizer([])).toBeNull();
    expect(
      pickLastUsedOrganizer([{ organizerId: "casa", organizerKind: "shared", lastUsedAt: null }]),
    ).toBeNull();
  });

  it("names the personal space Pessoal", () => {
    expect(PERSONAL_ORGANIZER_NAME).toBe("Pessoal");
  });
});
