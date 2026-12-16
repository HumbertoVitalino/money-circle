import { describe, expect, it } from "vitest";
import { balanceEmptyState, shouldShowWelcome } from "./welcome";

// Intent 261206, U4: BR2.1 (the welcome) and BR2.4 (the empty states of the balance block).

describe("shouldShowWelcome (BR2.1)", () => {
  it("shows to whom has no source, no starting wealth and never deferred", () => {
    expect(
      shouldShowWelcome({ hasAnySource: false, hasStartingWealth: false, welcomeDeferredAt: null }),
    ).toBe(true);
  });

  it("does not show with a source, a starting wealth or the mark", () => {
    expect(
      shouldShowWelcome({ hasAnySource: true, hasStartingWealth: false, welcomeDeferredAt: null }),
    ).toBe(false);
    expect(
      shouldShowWelcome({ hasAnySource: false, hasStartingWealth: true, welcomeDeferredAt: null }),
    ).toBe(false);
    expect(
      shouldShowWelcome({
        hasAnySource: false,
        hasStartingWealth: false,
        welcomeDeferredAt: new Date(),
      }),
    ).toBe(false);
  });
});

describe("balanceEmptyState (BR2.4)", () => {
  it("leads to the welcome without source nor wealth", () => {
    expect(balanceEmptyState({ hasAnySource: false, hasStartingWealth: false })).toBe("start");
  });

  it("asks only for the wealth when there is a source", () => {
    expect(balanceEmptyState({ hasAnySource: true, hasStartingWealth: false })).toBe("wealth");
  });

  it("shows the balance once the wealth is informed", () => {
    expect(balanceEmptyState({ hasAnySource: false, hasStartingWealth: true })).toBeNull();
    expect(balanceEmptyState({ hasAnySource: true, hasStartingWealth: true })).toBeNull();
  });
});
