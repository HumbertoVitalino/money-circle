import { describe, expect, it } from "vitest";
import { balanceEmptyState } from "./welcome";

// Intent 261206, U4: BR2.4 (the empty states of the balance block). Who sees the first steps (BR2.1
// then, FR1.1 since intent 261220) is tested in src/onboarding/domain/first-steps.test.ts.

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
