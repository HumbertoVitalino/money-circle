// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { balanceSlotOf, SwitchArea } from "./SwitchArea";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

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

// Intent 261220 (FR2.3): creating from the list offers to invite right away; switching does not.
describe("SwitchArea", () => {
  const organizers = [
    { organizerId: "o-0", name: "Pessoal", kind: "personal" as const },
    { organizerId: "o-1", name: "Casa", kind: "shared" as const },
  ];

  it("opens Lançamentos offering the invitation after creating, and without it after a switch", async () => {
    const createAction = vi.fn(async () => ({
      ok: true as const,
      value: { organizerId: "o-2", name: "Viagem", kind: "shared" as const },
    }));
    render(
      <SwitchArea
        organizers={organizers}
        currentId="o-0"
        switchAction={vi.fn(async () => ({ ok: true as const, value: undefined }))}
        createAction={createAction}
      />,
    );
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    await userEvent.click(await screen.findByTestId("organizer-option-Casa"));
    await waitFor(() => expect(push).toHaveBeenLastCalledWith("/inicio"));

    await userEvent.click(screen.getByTestId("organizer-switcher"));
    await userEvent.click(await screen.findByTestId("create-organizer"));
    await userEvent.type(await screen.findByTestId("organizer-name-input"), "Viagem");
    await userEvent.click(screen.getByTestId("organizer-create-save"));
    await waitFor(() => expect(push).toHaveBeenLastCalledWith("/inicio?convidar=1"));
    expect(createAction).toHaveBeenCalledWith({ name: "Viagem" });
  });
});
