// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { balanceSlotOf } from "./SwitchArea";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

// F4, NFR9.23: the balance slot of contract 8 over the balances action.
describe("balanceSlotOf", () => {
  it("answers the balances in cents by organizer id", async () => {
    const action = vi.fn(async () => ({
      ok: true as const,
      value: [
        // Intent 261206, U4 (BR7.3): each organizer's expenses of the month.
        { organizerId: "o-1", expenseCents: 5_000 },
        { organizerId: "o-2", expenseCents: 0 },
      ],
    }));
    const balances = await balanceSlotOf(action).getBalances(["o-1", "o-2"]);
    expect(action).toHaveBeenCalledWith({ organizerIds: ["o-1", "o-2"] });
    expect([...balances]).toEqual([
      ["o-1", 5_000],
      ["o-2", 0],
    ]);
  });

  it("turns a failed answer into an error the switcher swallows", async () => {
    const action = vi.fn(async () => ({
      ok: false as const,
      kind: "unexpected" as const,
      message: "Algo deu errado. Tente de novo.",
    }));
    await expect(balanceSlotOf(action).getBalances(["o-1"])).rejects.toThrow(
      "balances unavailable: unexpected",
    );
  });
});
