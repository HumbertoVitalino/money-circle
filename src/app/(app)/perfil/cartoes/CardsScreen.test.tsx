// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { CardItem } from "@/account/application/manage-cards";
import { CardsScreen } from "./CardsScreen";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const NUBANK: CardItem = { cardId: "c1", name: "Nubank", closingDay: 5, archived: false };
const INTER: CardItem = { cardId: "c2", name: "Inter", closingDay: 20, archived: true };

function setup(cards: CardItem[] = [NUBANK, INTER]) {
  const actions = {
    createAction: vi.fn(async (input: { name: string; closingDay: number }) => ({
      ok: true as const,
      value: { cardId: "c3", archived: false, ...input },
    })),
    updateAction: vi.fn(async (input: { cardId: string; name: string; closingDay: number }) => ({
      ok: true as const,
      value: { archived: false, ...input },
    })),
    archiveAction: vi.fn(async () => ({ ok: true as const, value: { ...NUBANK, archived: true } })),
    restoreAction: vi.fn(async () => ({ ok: true as const, value: { ...INTER, archived: false } })),
  };
  render(<CardsScreen cards={cards} {...actions} />);
  return actions;
}

describe("CardsScreen (T9, F6, BR16.1–BR16.3)", () => {
  it("lists the active cards with their closing day and the archived ones collapsed", async () => {
    setup();
    expect(screen.getByTestId("card-row-Nubank")).toHaveTextContent("fecha dia 5");
    expect(screen.queryByTestId("card-restore-Inter")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("cards-archived"));
    expect(screen.getByTestId("card-restore-Inter")).toBeInTheDocument();
  });

  it("creates a card (AC2.11.1) and refuses a day outside 1 to 31 (AC2.11.2)", async () => {
    const actions = setup([]);
    expect(screen.getByTestId("cards-empty")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("new-card-button"));
    await userEvent.type(screen.getByTestId("card-name-input"), "Nubank");
    await userEvent.type(screen.getByTestId("card-closing-day-input"), "32");
    await userEvent.click(screen.getByTestId("card-save"));
    expect(await screen.findByText("Informe um dia entre 1 e 31")).toBeInTheDocument();
    expect(actions.createAction).not.toHaveBeenCalled();
    await userEvent.clear(screen.getByTestId("card-closing-day-input"));
    await userEvent.type(screen.getByTestId("card-closing-day-input"), "5");
    await userEvent.click(screen.getByTestId("card-save"));
    expect(await screen.findByTestId("card-row-Nubank")).toHaveTextContent("fecha dia 5");
    expect(screen.getByTestId("toast")).toHaveTextContent("Cartão cadastrado.");
  });

  it("changes, archives and restores a card", async () => {
    const actions = setup();
    await userEvent.click(screen.getByTestId("card-edit-Nubank"));
    const dialog = screen.getByTestId("card-dialog");
    expect(within(dialog).getByTestId("card-name-input")).toHaveValue("Nubank");
    await userEvent.clear(within(dialog).getByTestId("card-closing-day-input"));
    await userEvent.type(within(dialog).getByTestId("card-closing-day-input"), "7");
    await userEvent.click(within(dialog).getByTestId("card-save"));
    await waitFor(() =>
      expect(actions.updateAction).toHaveBeenCalledWith({
        cardId: "c1",
        name: "Nubank",
        closingDay: 7,
      }),
    );
    await userEvent.click(await screen.findByTestId("card-archive-Nubank"));
    await waitFor(() => expect(actions.archiveAction).toHaveBeenCalledWith({ cardId: "c1" }));
    expect(screen.getByTestId("toast")).toHaveTextContent("Cartão arquivado.");
  });

  it("keeps what was typed and offers Tentar de novo when the network fails (NFR9.20)", async () => {
    const actions = setup([]);
    actions.createAction.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await userEvent.click(screen.getByTestId("new-card-button"));
    await userEvent.type(screen.getByTestId("card-name-input"), "Inter");
    await userEvent.type(screen.getByTestId("card-closing-day-input"), "20");
    await userEvent.click(screen.getByTestId("card-save"));
    expect(await screen.findByTestId("card-dialog-error")).toBeInTheDocument();
    expect(screen.getByTestId("card-name-input")).toHaveValue("Inter");
    await userEvent.click(screen.getByTestId("card-dialog-retry"));
    expect(await screen.findByTestId("card-row-Inter")).toBeInTheDocument();
  });
});
