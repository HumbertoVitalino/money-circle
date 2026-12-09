import { describe, expect, it } from "vitest";
import {
  type GuestShareItem,
  guestRule,
  guestShare,
  type ShareWeight,
  splitByShares,
  type SplitSubtotal,
} from "./guest-share";

const shared = (overrides: Partial<GuestShareItem> = {}): GuestShareItem => ({
  organizerId: "casa",
  organizerKind: "shared",
  amountCents: 1_000,
  ownership: "split",
  confirmationStatus: null,
  guestInOrganizer: true,
  guestPersonal: false,
  ownerActiveInOrganizer: true,
  authorIsGuest: false,
  namedIsGuest: false,
  ...overrides,
});

describe("NFR3.35 splitByShares", () => {
  it("100 cents by 1 to 1 to 1: the leftover cent by rank", () => {
    const shares: ShareWeight[] = [
      { membershipId: "c", weight: 1, rank: 3 },
      { membershipId: "a", weight: 1, rank: 1 },
      { membershipId: "b", weight: 1, rank: 2 },
    ];
    expect(splitByShares(100, shares)).toEqual([
      { membershipId: "a", cents: 34 },
      { membershipId: "b", cents: 33 },
      { membershipId: "c", cents: 33 },
    ]);
  });

  it("200 cents by 1 to 1 to 1, ties of rank by membershipId", () => {
    const shares: ShareWeight[] = [
      { membershipId: "b", weight: 1, rank: 1 },
      { membershipId: "a", weight: 1, rank: 1 },
      { membershipId: "c", weight: 1, rank: 2 },
    ];
    expect(splitByShares(200, shares)).toEqual([
      { membershipId: "a", cents: 67 },
      { membershipId: "b", cents: 67 },
      { membershipId: "c", cents: 66 },
    ]);
  });

  it("all weights at zero give zero parts", () => {
    expect(splitByShares(100, [{ membershipId: "a", weight: 0, rank: 1 }])).toEqual([
      { membershipId: "a", cents: 0 },
    ]);
  });

  it("200 generated cases with a fixed seed: the parts add up and stay within one cent", () => {
    let seed = 20_261_209;
    const random = (limit: number) => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed % limit;
    };
    for (let run = 0; run < 200; run += 1) {
      const count = 1 + random(6);
      const shares: ShareWeight[] = Array.from({ length: count }, (_, index) => ({
        membershipId: `m${String(random(1_000)).padStart(4, "0")}-${index}`,
        weight: 1 + random(500_000),
        rank: 1 + random(count),
      }));
      const total = random(10_000_000);
      const parts = splitByShares(total, shares);
      expect(parts.reduce((sum, part) => sum + part.cents, 0)).toBe(total);
      const weightSum = shares.reduce((sum, share) => sum + share.weight, 0);
      for (const part of parts) {
        const weight = shares.find((s) => s.membershipId === part.membershipId)!.weight;
        const exact = (BigInt(total) * BigInt(weight)) / BigInt(weightSum);
        expect(BigInt(part.cents) - exact >= 0n && BigInt(part.cents) - exact <= 1n).toBe(true);
      }
    }
  });
});

describe("BR6.1 rule of each purchase", () => {
  it("not a member in the month: zero", () => {
    expect(guestRule(shared({ guestInOrganizer: false }))).toBe("zero");
  });

  it("her own Pessoal whole; another person's Pessoal zero", () => {
    const personal = { organizerKind: "personal" as const, ownership: null };
    expect(guestRule(shared({ ...personal, guestPersonal: true }))).toBe("full");
    expect(guestRule(shared({ ...personal, guestPersonal: false }))).toBe("zero");
  });

  it("an organizer without the owner: what she launched is hers whole (A. Inteira para Ana)", () => {
    expect(
      guestRule(shared({ ownerActiveInOrganizer: false, authorIsGuest: true, ownership: "split" })),
    ).toBe("full");
    expect(guestRule(shared({ ownerActiveInOrganizer: false, authorIsGuest: false }))).toBe(
      "split",
    );
  });

  it("the rule of app.my_share_inputs", () => {
    expect(guestRule(shared({ ownership: "split" }))).toBe("split");
    expect(guestRule(shared({ ownership: "author", authorIsGuest: true }))).toBe("full");
    expect(guestRule(shared({ ownership: "author", authorIsGuest: false }))).toBe("zero");
    expect(
      guestRule(
        shared({ ownership: "member", confirmationStatus: "confirmed", namedIsGuest: true }),
      ),
    ).toBe("full");
    expect(
      guestRule(shared({ ownership: "member", confirmationStatus: "pending", namedIsGuest: true })),
    ).toBe("zero");
  });
});

const subtotal = (overrides: Partial<SplitSubtotal> = {}): SplitSubtotal => ({
  organizerId: "casa",
  name: "Casa",
  subtotalCents: 20_000,
  splitStatus: "open",
  splitTotalCents: 100_000,
  members: [
    { membershipId: "rafa", shareCents: 30_000, proportionBasisPoints: 3_000, leftoverRank: 2 },
    { membershipId: "ana", shareCents: 40_000, proportionBasisPoints: 4_000, leftoverRank: 1 },
    { membershipId: "caio", shareCents: 30_000, proportionBasisPoints: 3_000, leftoverRank: 3 },
  ],
  activeMembers: 3,
  guestMembershipId: "ana",
  readerActive: true,
  ...overrides,
});

describe("BR6.1, BR6.2 guest share", () => {
  it("AC4.6.1: the whole purchases plus her part of the Dividida subtotal", () => {
    const items = [
      shared({ amountCents: 20_000 }),
      shared({
        organizerKind: "personal",
        ownership: null,
        guestPersonal: true,
        amountCents: 14_000,
      }),
    ];
    expect(guestShare(true, items, [subtotal()])).toEqual({
      shareCents: 14_000 + 8_000,
      partial: false,
      waitingOrganizers: [],
    });
  });

  it("without a guest it is zero", () => {
    expect(guestShare(false, [shared()], [subtotal()]).shareCents).toBe(0);
  });

  it("a Divisão still waiting: partial, named only to an active reader", () => {
    const waiting = subtotal({ splitStatus: "missing" });
    expect(guestShare(true, [], [waiting])).toEqual({
      shareCents: 0,
      partial: true,
      waitingOrganizers: [{ organizerId: "casa", name: "Casa" }],
    });
    expect(guestShare(true, [], [{ ...waiting, readerActive: false }]).waitingOrganizers).toEqual(
      [],
    );
  });

  it("fewer than 2 active members: all of it for her when she is the one there", () => {
    expect(guestShare(true, [], [subtotal({ activeMembers: 1 })]).shareCents).toBe(20_000);
    expect(
      guestShare(true, [], [subtotal({ activeMembers: 1, guestMembershipId: null })]).shareCents,
    ).toBe(0);
  });

  it("a frozen month uses the stored shares; a zero split total uses the basis points", () => {
    expect(guestShare(true, [], [subtotal({ splitStatus: "frozen" })]).shareCents).toBe(8_000);
    expect(
      guestShare(true, [], [subtotal({ splitStatus: "frozen", splitTotalCents: 0 })]).shareCents,
    ).toBe(8_000);
  });
});
