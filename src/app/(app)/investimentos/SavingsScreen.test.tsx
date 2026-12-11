// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SavingsScreenData } from "@/app/_server/savings-use-cases";
import type { SavingsBoxV1, SavingsMovementV1 } from "@/savings/contracts/savings-port.v1";
import { SavingsScreen, type SavingsScreenProps } from "./SavingsScreen";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

// Intent 261206, U6 (R13; F1 to F7, BR1.1 to BR1.10, NFR3.49): the flows of the screen, the
// refusals that keep what was typed, the notices in text and the state without a starting wealth.
const KEY = "4d5e6f70-8192-4cad-9e2f-3a4b5c6d7e8f";
const RESERVA: SavingsBoxV1 = {
  boxId: "b1",
  name: "Reserva",
  currentValueCents: 60_000,
  archived: false,
};
const VIAGEM: SavingsBoxV1 = { boxId: "b2", name: "Viagem", currentValueCents: 0, archived: false };
const ANTIGA: SavingsBoxV1 = { boxId: "b3", name: "Antiga", currentValueCents: 0, archived: true };
const INVEST: SavingsMovementV1 = {
  movementId: "m1",
  kind: "invest",
  amountCents: 50_000,
  occurredOn: "2026-12-05",
};

const ok = <T,>(value: T) => ({ ok: true as const, value });

function data(over: Partial<SavingsScreenData> = {}): SavingsScreenData {
  return {
    list: ok({ boxes: [RESERVA, VIAGEM, ANTIGA], totalCents: 60_000 }),
    top: ok({
      state: "balance",
      month: "2026-12",
      startMonth: "2026-09",
      balanceCents: 30_000,
      totalWealthCents: 90_000,
      closings: { "2026-11": 500_000, "2026-12": 30_000 },
    }),
    today: "2026-12-10",
    ...over,
  };
}

function setup(
  over: Partial<SavingsScreenData> = {},
  actionsOver: Partial<SavingsScreenProps> = {},
) {
  const props: SavingsScreenProps = {
    data: data(over),
    createAction: vi.fn(async (input: { name: string }) =>
      ok({ ...VIAGEM, boxId: "b9", name: input.name }),
    ),
    renameAction: vi.fn(async () => ok(undefined)),
    updateValueAction: vi.fn(async () => ok(undefined)),
    archiveAction: vi.fn(async () => ok(undefined)),
    restoreAction: vi.fn(async () => ok(undefined)),
    investAction: vi.fn(async () => ok(undefined)),
    redeemAction: vi.fn(async () => ok(undefined)),
    deleteMovementAction: vi.fn(async () => ok(undefined)),
    loadMovementsAction: vi.fn(async () => ok({ items: [INVEST], nextCursor: null })),
    newKey: () => KEY,
    ...actionsOver,
  };
  render(<SavingsScreen {...props} />);
  return props;
}

beforeEach(() => refresh.mockReset());

describe("SavingsScreen (R13)", () => {
  it("shows the total in the boxes, the balance and the total wealth, the boxes by name and the archived ones (F1)", () => {
    setup();
    expect(screen.getByRole("heading", { name: "Investimentos" })).toBeInTheDocument();
    expect(screen.getByTestId("savings-total")).toHaveTextContent("R$ 600,00");
    expect(screen.getByTestId("savings-balance")).toHaveTextContent("R$ 300,00");
    expect(screen.getByText("Patrimônio total (saldo + caixinhas)")).toBeInTheDocument();
    expect(screen.getByTestId("savings-total-wealth")).toHaveTextContent("R$ 900,00");
    const names = within(screen.getByTestId("savings-list"))
      .getAllByRole("listitem")
      .map((item) => item.getAttribute("data-testid"));
    expect(names).toEqual(["savings-box-Reserva", "savings-box-Viagem"]);
    expect(screen.getByTestId("savings-archived")).toHaveTextContent("Arquivadas (1)");
  });

  it("creates a box with what it already has, and keeps what was typed on a refusal (F2, BR1.1)", async () => {
    const createAction = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        kind: "conflict",
        reason: "name.taken",
        message: "Você já tem uma caixinha com esse nome.",
      })
      .mockResolvedValueOnce(ok({ ...VIAGEM, boxId: "b9", name: "Carro" }));
    setup({}, { createAction });
    await userEvent.click(screen.getByTestId("savings-new"));
    await userEvent.type(screen.getByTestId("savings-box-name"), "Carro");
    await userEvent.type(screen.getByTestId("amount-input"), "3000");
    await userEvent.click(screen.getByTestId("savings-box-save"));
    expect(await screen.findByTestId("savings-box-dialog-error")).toHaveTextContent(
      "Você já tem uma caixinha com esse nome.",
    );
    expect(screen.getByTestId("savings-box-name")).toHaveValue("Carro");
    expect(createAction).toHaveBeenCalledWith({ name: "Carro", initialValue: "3.000" });
    await userEvent.click(screen.getByTestId("savings-box-save"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(screen.queryByTestId("savings-box-dialog")).not.toBeInTheDocument();
  });

  it("refuses an empty name in the field, before sending (BR1.1)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("savings-new"));
    await userEvent.click(screen.getByTestId("savings-box-save"));
    expect(screen.getByText("Use de 1 a 40 caracteres.")).toBeInTheDocument();
    expect(props.createAction).not.toHaveBeenCalled();
  });

  it("invests with the key of the opening and warns in text when the month goes negative, without blocking (F3, BR1.5)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("savings-invest-Reserva"));
    expect(screen.getByRole("dialog", { name: "Aplicar em Reserva" })).toBeInTheDocument();
    await userEvent.type(screen.getByTestId("amount-input"), "500");
    const notice = screen.getByTestId("savings-negative-notice");
    expect(notice).toHaveAttribute("role", "status");
    expect(notice).toHaveTextContent("Seu saldo de dezembro vai ficar negativo em R$ 200,00.");
    await userEvent.click(screen.getByTestId("savings-movement-save"));
    await waitFor(() =>
      expect(props.investAction).toHaveBeenCalledWith({
        boxId: "b1",
        amount: "500",
        occurredOn: "2026-12-10",
        idempotencyKey: KEY,
      }),
    );
  });

  it("a redemption above the value keeps the dialog with the value of the box (F4, AC5.1.3)", async () => {
    setup(
      {},
      {
        redeemAction: vi.fn(async () => ({
          ok: false as const,
          kind: "validation" as const,
          reason: "redeem.aboveValue",
          message: "A caixinha tem R$ 600,00.",
        })),
      },
    );
    await userEvent.click(screen.getByTestId("savings-redeem-Reserva"));
    await userEvent.type(screen.getByTestId("amount-input"), "700");
    // A redemption never warns about a negative month (BR1.5 is for investments).
    expect(screen.getByTestId("savings-negative-notice")).toHaveTextContent("");
    await userEvent.click(screen.getByTestId("savings-movement-save"));
    expect(await screen.findByTestId("savings-movement-error")).toHaveTextContent(
      "A caixinha tem R$ 600,00.",
    );
    expect(screen.getByTestId("amount-input")).toHaveValue("700");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("updates the value from the current one (F5, BR1.7)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("savings-update-Reserva"));
    expect(screen.getByTestId("amount-input")).toHaveValue("600,00");
    await userEvent.clear(screen.getByTestId("amount-input"));
    await userEvent.type(screen.getByTestId("amount-input"), "650");
    await userEvent.click(screen.getByTestId("savings-value-save"));
    await waitFor(() =>
      expect(props.updateValueAction).toHaveBeenCalledWith({ boxId: "b1", value: "650" }),
    );
  });

  it("shows the history and deletes a movement after a confirmation that tells its effect (F6, BR1.10)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("savings-history-Reserva"));
    const history = await screen.findByTestId("savings-movements-Reserva");
    expect(await within(history).findByText("Aplicação")).toBeInTheDocument();
    expect(history).toHaveTextContent("05/12/2026");
    await userEvent.click(within(history).getByTestId("savings-movement-delete"));
    const dialog = await screen.findByRole("alertdialog", { name: "Apagar movimento?" });
    expect(dialog).toHaveTextContent(
      "A caixinha perde R$ 500,00 e o saldo de dezembro sobe R$ 500,00.",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Apagar" }));
    await waitFor(() =>
      expect(props.deleteMovementAction).toHaveBeenCalledWith({ boxId: "b1", movementId: "m1" }),
    );
  });

  it("archives only at zero, with the reason in text, and restores from Arquivadas (F7, BR1.8)", async () => {
    const props = setup();
    expect(screen.getByTestId("savings-archive-Reserva")).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByTestId("savings-archive-Reserva")).toHaveAccessibleDescription(
      "Resgate tudo para arquivar.",
    );
    await userEvent.click(screen.getByTestId("savings-archive-Reserva"));
    expect(props.archiveAction).not.toHaveBeenCalled();
    await userEvent.click(screen.getByTestId("savings-archive-Viagem"));
    await waitFor(() => expect(props.archiveAction).toHaveBeenCalledWith({ boxId: "b2" }));
    await userEvent.click(screen.getByTestId("savings-archived"));
    await userEvent.click(screen.getByTestId("savings-restore-Antiga"));
    await waitFor(() => expect(props.restoreAction).toHaveBeenCalledWith({ boxId: "b3" }));
  });

  it("without a starting wealth: no Aplicar nor Resgatar, and the way to inform it (NFR3.49)", () => {
    setup({ top: ok({ state: "no-wealth", month: "2026-12" }) });
    expect(screen.getByTestId("savings-no-wealth")).toHaveTextContent("Informe seu patrimônio");
    expect(screen.queryByTestId("savings-invest-Reserva")).not.toBeInTheDocument();
    expect(screen.queryByTestId("savings-redeem-Reserva")).not.toBeInTheDocument();
    expect(screen.getByTestId("savings-update-Reserva")).toBeInTheDocument();
  });

  it("empty and error states: the invitation, and each failed read with its own warning (F1.5, F1.6)", async () => {
    const { unmount } = render(
      <SavingsScreen
        {...{
          ...setupProps(),
          data: data({ list: ok({ boxes: [], totalCents: 0 }) }),
        }}
      />,
    );
    expect(screen.getByTestId("savings-empty")).toHaveTextContent(
      "Crie uma caixinha para separar o que você guarda.",
    );
    unmount();
    render(
      <SavingsScreen {...setupProps()} data={data({ list: { ok: false }, top: { ok: false } })} />,
    );
    expect(screen.getByText("Não foi possível carregar as caixinhas.")).toBeInTheDocument();
    expect(screen.getByTestId("savings-top-error")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("retry-button"));
    expect(refresh).toHaveBeenCalled();
  });
});

function setupProps(): SavingsScreenProps {
  return {
    data: data(),
    createAction: vi.fn(),
    renameAction: vi.fn(),
    updateValueAction: vi.fn(),
    archiveAction: vi.fn(),
    restoreAction: vi.fn(),
    investAction: vi.fn(),
    redeemAction: vi.fn(),
    deleteMovementAction: vi.fn(),
    loadMovementsAction: vi.fn(),
  };
}
