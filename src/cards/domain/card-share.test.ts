import { describe, expect, it } from "vitest";
import { type CardShareStatus, isOpen, transition, visibleShareStatus } from "./card-share";

const ALL: CardShareStatus[] = ["invited", "active", "refused", "cancelled", "ended"];

describe("BR2.3 to BR2.6 transitions", () => {
  it("accepting or refusing an invitation", () => {
    expect(transition("invited", { kind: "accept" })).toEqual({
      ok: true,
      status: "active",
      endReason: null,
    });
    expect(transition("invited", { kind: "refuse" })).toMatchObject({ status: "refused" });
  });

  it("an answer that lost the race is a conflict (NFR3.38)", () => {
    for (const status of ["active", "refused", "cancelled", "ended"] as const) {
      expect(transition(status, { kind: "accept" })).toEqual({ ok: false, error: "conflict" });
    }
  });

  it("cancels only a waiting invitation; an accepted one is a conflict", () => {
    expect(transition("invited", { kind: "cancel" })).toMatchObject({ status: "cancelled" });
    expect(transition("active", { kind: "cancel" })).toEqual({ ok: false, error: "conflict" });
    expect(transition("ended", { kind: "cancel" })).toEqual({ ok: false, error: "not-found" });
  });

  it("the owner stops sharing, the guest leaves", () => {
    expect(transition("active", { kind: "end", by: "owner" })).toEqual({
      ok: true,
      status: "ended",
      endReason: "owner-stopped",
    });
    expect(transition("active", { kind: "end", by: "guest" })).toMatchObject({
      endReason: "guest-left",
    });
    expect(transition("invited", { kind: "end", by: "owner" })).toEqual({
      ok: false,
      error: "not-found",
    });
  });

  it("the automatic end ends an active share and cancels an invitation (BR2.6)", () => {
    expect(transition("active", { kind: "auto-end", reason: "no-shared-organizer" })).toEqual({
      ok: true,
      status: "ended",
      endReason: "no-shared-organizer",
    });
    expect(transition("invited", { kind: "auto-end", reason: "account-deleted" })).toMatchObject({
      status: "cancelled",
    });
  });

  it("final states never change", () => {
    for (const status of ["refused", "cancelled", "ended"] as const) {
      for (const event of [
        { kind: "accept" },
        { kind: "refuse" },
        { kind: "end", by: "owner" },
        { kind: "auto-end", reason: "account-deleted" },
      ] as const) {
        expect(transition(status, event).ok).toBe(false);
      }
    }
  });
});

describe("what each reader sees", () => {
  it("only invited and active are open", () => {
    expect(ALL.filter(isOpen)).toEqual(["invited", "active"]);
  });

  it("the owner sees the invitation; the guest only the active share", () => {
    expect(visibleShareStatus("invited", "owner")).toBe("invited");
    expect(visibleShareStatus("invited", "guest")).toBeNull();
    expect(visibleShareStatus("active", "guest")).toBe("active");
    for (const status of ["refused", "cancelled", "ended"] as const) {
      expect(visibleShareStatus(status, "owner")).toBeNull();
    }
  });
});
