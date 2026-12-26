import { describe, expect, it } from "vitest";
import { reconcile } from "./reconcile";

// Intent 261206, U4 (NFR3.26): the four sums of the panel close to the cent.

describe("reconcile", () => {
  it("passes when organizers, categories and lines add up to my expenses", () => {
    expect(
      reconcile({
        myExpensesCents: 300,
        byOrganizer: [{ myShareCents: 100 }, { myShareCents: 200 }],
        byCategory: [{ myShareCents: 300 }],
        lines: [{ myValueCents: 150 }, { myValueCents: 150 }],
      }),
    ).toEqual({ ok: true });
  });

  it("names every sum that does not close", () => {
    expect(
      reconcile({
        myExpensesCents: 300,
        byOrganizer: [{ myShareCents: 299 }],
        byCategory: [{ myShareCents: 300 }],
        lines: [{ myValueCents: 301 }],
      }),
    ).toEqual({ ok: false, error: "MISMATCH", sums: ["byOrganizer", "lines"] });
  });

  it("skips the lines when they were not read, and reports an overflow", () => {
    expect(
      reconcile({ myExpensesCents: 0, byOrganizer: [], byCategory: [{ myShareCents: 1 }] }),
    ).toEqual({ ok: false, error: "MISMATCH", sums: ["byCategory"] });
    expect(
      reconcile({
        myExpensesCents: 0,
        byOrganizer: [{ myShareCents: Number.MAX_SAFE_INTEGER }, { myShareCents: 1 }],
        byCategory: [],
      }),
    ).toEqual({ ok: false, error: "OVERFLOW" });
  });
});
