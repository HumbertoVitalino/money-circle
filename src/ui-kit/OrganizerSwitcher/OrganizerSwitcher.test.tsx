// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectOnSheet } from "@/testing/sheet-expectations";
import { OrganizerSwitcher, type OrganizerSwitcherProps } from "./OrganizerSwitcher";

// BR9.2, BR9.3, F1, NFR8.3, NFR10.8: the switcher with its list, keyboard and creation.
const PESSOAL = { organizerId: "o-0", name: "Pessoal", kind: "personal" as const };
const MANY = [
  PESSOAL,
  ...Array.from({ length: 19 }, (_, i) => ({
    organizerId: `o-${i + 1}`,
    name: `Organizador ${String(i + 1).padStart(2, "0")}`,
    kind: "shared" as const,
  })),
];

function setup(overrides: Partial<OrganizerSwitcherProps> = {}) {
  const props: OrganizerSwitcherProps = {
    organizers: MANY,
    currentId: "o-0",
    onSwitch: vi.fn(async () => ({ ok: true as const })),
    onCreate: vi.fn(async () => ({ ok: true as const })),
    onChanged: vi.fn(),
    ...overrides,
  };
  render(<OrganizerSwitcher {...props} />);
  return props;
}

describe("OrganizerSwitcher", () => {
  it("is a 44 px pill, not a title: the screen has its own h1 (intent 261214, FR6.1)", () => {
    setup();
    expect(screen.getByTestId("organizer-switcher")).toHaveClass("rounded-full", "h-11");
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  it("opens its list above the (+), so Criar organizador stays within reach on a short screen (intent 261214)", async () => {
    setup();
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    const list = await screen.findByRole("listbox", { name: "Organizadores" });
    expect(list.closest('[class*="--layer-fab)+1"]')).toContainElement(
      screen.getByTestId("create-organizer"),
    );
  });

  it("shows the current organizer and lists all 20, the current one selected (NFR10.8)", async () => {
    setup();
    expect(screen.getByTestId("organizer-name")).toHaveTextContent("Pessoal");
    expect(screen.getByTestId("organizer-switcher")).toHaveAccessibleName(
      "Organizador atual: Pessoal",
    );
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    const list = await screen.findByRole("listbox", { name: "Organizadores" });
    const options = within(list).getAllByRole("option");
    expect(options).toHaveLength(20);
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    expect(options[0]).toHaveFocus();
    expect(screen.queryByTestId("organizer-switcher-empty")).not.toBeInTheDocument();
  });

  it("moves with the arrows, chooses with Enter and reads the new organizer (BR9.3)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    await screen.findByRole("listbox");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    await waitFor(() => expect(props.onSwitch).toHaveBeenCalledWith("o-2"));
    await waitFor(() => expect(props.onChanged).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("closes with Escape and gives the focus back to the switcher", async () => {
    setup();
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    await screen.findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
    expect(screen.getByTestId("organizer-switcher")).toHaveFocus();
  });

  it("shows a failed switch inside the list and stays", async () => {
    const props = setup({
      onSwitch: vi.fn(async () => ({ ok: false as const, message: "Não encontrado." })),
    });
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    await userEvent.click(await screen.findByTestId("organizer-option-Organizador 03"));
    expect(await screen.findByTestId("organizer-switcher-error")).toHaveTextContent(
      "Não encontrado.",
    );
    expect(props.onChanged).not.toHaveBeenCalled();
  });

  it("invites to create the first shared organizer when there is only Pessoal", async () => {
    setup({ organizers: [PESSOAL] });
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    expect(await screen.findByTestId("organizer-switcher-empty")).toHaveTextContent(
      "Crie um organizador para organizar o dinheiro com outras pessoas.",
    );
  });

  it("U5, intent 261206 U4: shows each organizer's expenses of the month once the slot answers (BR7.3)", async () => {
    const getBalances = vi.fn(
      async (ids: string[]) =>
        new Map<string, number>([
          [ids[0]!, 123_456],
          [ids[1]!, 0],
        ]),
    );
    setup({ organizers: MANY.slice(0, 2), balanceSlot: { getBalances } });
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    // The list opens without waiting for the values (NFR1.19).
    expect(await screen.findByRole("listbox")).toBeInTheDocument();
    const pessoal = await screen.findByTestId("organizer-balance-Pessoal");
    expect(pessoal).toHaveTextContent("saídas do mês − R$ 1.234,56");
    expect(screen.getByTestId("organizer-balance-Organizador 01")).toHaveTextContent("− R$ 0,00");
    expect(getBalances).toHaveBeenCalledWith(["o-0", "o-1"]);
  });

  it("U5: keeps working without balances when the slot fails (NFR9.23)", async () => {
    const props = setup({
      balanceSlot: { getBalances: vi.fn(async () => Promise.reject(new Error("offline"))) },
    });
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    await screen.findByRole("listbox");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(props.onSwitch).toHaveBeenCalledWith("o-1"));
    expect(screen.queryByTestId("organizer-balance-Pessoal")).not.toBeInTheDocument();
    expect(screen.queryByTestId("organizer-switcher-error")).not.toBeInTheDocument();
  });

  it("creates an organizer, validating the name and keeping it after a failure (BR9.1, NFR9.15)", async () => {
    const onCreate = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ ok: true });
    const props = setup({ organizers: [PESSOAL], onCreate });
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    await userEvent.click(await screen.findByTestId("create-organizer"));
    await userEvent.click(await screen.findByTestId("organizer-create-save"));
    expect(screen.getByText("Dê um nome ao organizador")).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();

    await userEvent.type(screen.getByTestId("organizer-name-input"), "Casa");
    await userEvent.click(screen.getByTestId("organizer-create-save"));
    expect(await screen.findByText("Algo deu errado. Tente de novo.")).toBeInTheDocument();
    expect(screen.getByTestId("organizer-name-input")).toHaveValue("Casa");

    await userEvent.click(screen.getByTestId("organizer-create-save"));
    await waitFor(() => expect(props.onChanged).toHaveBeenCalledTimes(1));
    expect(onCreate).toHaveBeenLastCalledWith("Casa");
    expect(screen.queryByTestId("create-organizer-dialog")).not.toBeInTheDocument();
  });

  it("keeps the focus in the name field while the list closes, so no key typed there is lost", async () => {
    setup({ organizers: [PESSOAL] });
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    await screen.findByRole("listbox");
    await userEvent.keyboard("{Tab}");
    expect(screen.getByTestId("create-organizer")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const input = await screen.findByTestId("organizer-name-input");
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
    await waitFor(() => expect(input).toHaveFocus());
    expect(screen.getByTestId("organizer-switcher")).not.toHaveFocus();
    await userEvent.keyboard("Casa");
    expect(input).toHaveValue("Casa");
  });

  it("still gives the focus back to the switcher when the list closes without creating", async () => {
    setup({ organizers: [PESSOAL] });
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    await userEvent.click(await screen.findByTestId("create-organizer"));
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByTestId("create-organizer-dialog")).not.toBeInTheDocument(),
    );
    expect(screen.getByTestId("organizer-switcher")).toHaveFocus();
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    await screen.findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
    expect(screen.getByTestId("organizer-switcher")).toHaveFocus();
  });
});

// Intent 261214, U4 (FR6.1, FR6.5, FR3.3; mockups.md "Lançamentos"): the pill under the title,
// the brand's own icons, "Criar organizador" on the common Sheet and no kitten in the list.
describe("OrganizerSwitcher in the new design (U4)", () => {
  it("is a pill with the organizer's name and the brand's arrow, outside any heading", () => {
    setup();
    const trigger = screen.getByTestId("organizer-switcher");
    expect(trigger).toHaveClass("rounded-full", "bg-muted");
    expect(trigger).toHaveAccessibleName("Organizador atual: Pessoal");
    expect(trigger.querySelector('[data-icon="expand"]')).not.toBeNull();
    expect(trigger.closest("h1")).toBeNull();
  });

  it("marks the current organizer with the brand's check, never a lucide icon", async () => {
    setup();
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    const current = await screen.findByTestId("organizer-option-Pessoal");
    expect(current.querySelector('[data-icon="done"]')).not.toBeNull();
    expect(document.querySelector(".lucide")).toBeNull();
  });

  it("says there is no shared organizer without the kitten (FR3.3)", async () => {
    setup({ organizers: [PESSOAL] });
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    expect(await screen.findByTestId("organizer-switcher-empty")).toBeInTheDocument();
    expect(screen.queryByTestId("brand-mascot")).not.toBeInTheDocument();
  });

  it("opens Criar organizador as the sheet on level 0, with Criar in apricot at its foot", async () => {
    setup();
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    await userEvent.click(await screen.findByTestId("create-organizer"));
    await screen.findByTestId("create-organizer-dialog");
    expectOnSheet({
      name: "Criar organizador",
      testId: "create-organizer-dialog",
      level: 0,
      action: "organizer-create-save",
    });
    expect(screen.getByTestId("organizer-name-input")).toHaveFocus();
  });

  it("keeps the validation message of the name in the sheet", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("organizer-switcher"));
    await userEvent.click(await screen.findByTestId("create-organizer"));
    await userEvent.click(await screen.findByTestId("organizer-create-save"));
    expect(await screen.findByText("Dê um nome ao organizador")).toBeInTheDocument();
    expect(props.onCreate).not.toHaveBeenCalled();
  });
});
