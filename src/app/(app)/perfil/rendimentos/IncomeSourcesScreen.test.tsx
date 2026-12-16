// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { IncomeSourcesData, MonthEntriesData } from "@/app/_server/personal-income-use-cases";
import type { IncomeSourceV1 } from "@/personal-income/contracts/personal-income-port.v1";
import { expectEmptyList, expectScreenTitle } from "@/testing/screen-expectations";
import { expectOnlyAccent } from "@/testing/sheet-expectations";
import type { ActionResult } from "../../app-handlers";
import {
  DELETE_IMPACT,
  IncomeSourcesScreen,
  type IncomeSourcesScreenProps,
} from "./IncomeSourcesScreen";

const refresh = vi.fn();
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// Intent 261206, U1 (R3: Perfil > Rendimentos; F1–F5, AC1.1.1–AC1.1.5, Q2).

const SALARIO: IncomeSourceV1 = {
  sourceId: "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d",
  name: "Salário",
  startMonth: "2026-10",
  endMonth: null,
  currentDefaultCents: 300_000,
};

const DATA: IncomeSourcesData = {
  month: "2026-12",
  open: [SALARIO],
  ended: [],
  monthTotalCents: 300_000,
};

const ok = <T,>(value: T): ActionResult<T> => ({ ok: true, value });

// U2: the entries of December, with one adjustment and one one-off income.
const ENTRIES: MonthEntriesData = {
  month: "2026-12",
  currentMonth: "2026-12",
  today: "2026-12-07",
  income: {
    month: "2026-12",
    sources: [
      {
        sourceId: SALARIO.sourceId,
        name: "Salário",
        defaultCents: 300_000,
        adjustedCents: 250_000,
        effectiveCents: 250_000,
      },
    ],
    oneOffs: [
      {
        oneOffId: "0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e",
        receivedOn: "2026-12-05",
        amountCents: 30_000,
        description: "Venda",
      },
    ],
    splitIncomeCents: 250_000,
    totalIncomeCents: 280_000,
  },
  splits: [{ organizerId: "o1", organizerName: "Casa", frozen: false }],
};

function setup(overrides: Partial<IncomeSourcesScreenProps> = {}) {
  const props: IncomeSourcesScreenProps = {
    data: DATA,
    entries: ENTRIES,
    createAction: vi.fn(async () => ok(SALARIO)),
    changeAction: vi.fn(async () => ok(SALARIO)),
    endAction: vi.fn(async () => ok(undefined)),
    deleteAction: vi.fn(async () => ok(undefined)),
    saveMonthAction: vi.fn(async () => ok(undefined)),
    addOneOffAction: vi.fn(async () =>
      ok({ oneOffId: "n1", receivedOn: "2026-11-30", amountCents: 1, description: "x" }),
    ),
    removeOneOffAction: vi.fn(async () => ok(undefined)),
    ...overrides,
  };
  render(<IncomeSourcesScreen {...props} />);
  return props;
}

afterEach(() => {
  refresh.mockReset();
  push.mockReset();
});

describe("Entradas do mês (U2: BR5.1–BR5.3, F1–F5)", () => {
  it("shows the month, its totals and [Abrir]; the arrows never go past the current month", async () => {
    setup();
    const section = screen.getByTestId("month-income-section");
    expect(within(section).getByRole("heading", { name: "Entradas do mês" })).toBeInTheDocument();
    expect(within(section).getByTestId("month-title")).toHaveTextContent(/dezembro/i);
    expect(within(section).getByTestId("month-income-section-split")).toHaveTextContent(
      "R$ 2.500,00",
    );
    expect(within(section).getByTestId("month-income-section-total")).toHaveTextContent(
      "R$ 2.800,00",
    );
    await userEvent.click(within(section).getByTestId("month-next"));
    expect(push).not.toHaveBeenCalled();
    await userEvent.click(within(section).getByTestId("month-previous"));
    expect(push).toHaveBeenCalledWith("/perfil/rendimentos?mes=2026-11", { scroll: false });
  });

  it("never goes before 2000-01", async () => {
    setup({ entries: { ...ENTRIES, month: "2000-01" } });
    await userEvent.click(screen.getByTestId("month-previous"));
    expect(push).not.toHaveBeenCalled();
  });

  it("opens R4, saves, says so and gives the focus back to [Abrir] (F1, F2)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("month-income-open"));
    expect(screen.getByRole("dialog", { name: "Entradas de dezembro" })).toBeInTheDocument();
    expect(screen.getByTestId("month-income-notices")).toHaveTextContent(
      "A Divisão de dezembro da Casa será recalculada.",
    );
    const input = screen.getByRole("textbox", { name: "Salário neste mês" });
    await userEvent.clear(input);
    await userEvent.type(input, "0");
    await userEvent.click(screen.getByTestId("month-income-save"));
    await waitFor(() =>
      expect(props.saveMonthAction).toHaveBeenCalledWith({
        month: "2026-12",
        lines: [{ sourceId: SALARIO.sourceId, amountCents: 0 }],
      }),
    );
    expect(await screen.findByText("Entradas de dezembro salvas.")).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId("month-income-open")).toHaveFocus());
  });

  it("keeps R4 open with the message of the failed line (BR1.8)", async () => {
    setup({
      saveMonthAction: vi.fn(async () => ({
        ok: false as const,
        kind: "validation" as const,
        reason: "adjustment.amount",
        message: "Informe um valor entre R$ 0,00 e R$ 9.999.999,99",
        line: 0,
      })),
    });
    await userEvent.click(screen.getByTestId("month-income-open"));
    const input = screen.getByRole("textbox", { name: "Salário neste mês" });
    await userEvent.clear(input);
    await userEvent.type(input, "10");
    await userEvent.click(screen.getByTestId("month-income-save"));
    expect(
      await screen.findByText("Informe um valor entre R$ 0,00 e R$ 9.999.999,99"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("month-income-dialog")).toBeInTheDocument();
  });

  it("adds a one-off income from R4 and says the month when it falls in another (F4)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("month-income-open"));
    await userEvent.click(screen.getByTestId("month-income-add-one-off"));
    const date = screen.getByTestId("one-off-date-input");
    expect(date).toHaveValue("2026-12-07");
    fireEvent.change(date, { target: { value: "2026-11-30" } });
    await userEvent.type(screen.getAllByTestId("amount-input").at(-1)!, "10000");
    await userEvent.type(screen.getByTestId("one-off-description-input"), "Bico");
    await userEvent.click(screen.getByTestId("one-off-save"));
    await waitFor(() =>
      expect(props.addOneOffAction).toHaveBeenCalledWith(
        expect.objectContaining({
          receivedOn: "2026-11-30",
          amountCents: 10_000,
          description: "Bico",
        }),
      ),
    );
    expect(await screen.findByText("Entrada lançada em novembro.")).toBeInTheDocument();
    expect(screen.getByTestId("month-income-dialog")).toBeInTheDocument();
  });

  it("removes a one-off income after the confirmation (F5)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("month-income-open"));
    await userEvent.click(screen.getByRole("button", { name: "Excluir Venda" }));
    const confirm = await screen.findByTestId("month-income-remove-confirm");
    await userEvent.click(within(confirm).getByRole("button", { name: "Excluir entrada" }));
    await waitFor(() =>
      expect(props.removeOneOffAction).toHaveBeenCalledWith({
        oneOffId: "0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e",
      }),
    );
    expect(await screen.findByText("Entrada excluída.")).toBeInTheDocument();
  });
});

describe("IncomeSourcesScreen (R3)", () => {
  it("shows Rendimentos with the way back to Perfil and the list of sources", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1, name: "Rendimentos" })).toBeInTheDocument();
    expect(screen.getByTestId("back-link")).toHaveAttribute("href", "/perfil");
    expect(screen.getByTestId("income-source-row-Salário")).toHaveTextContent("desde out/2026");
  });

  // Intent 261214, U4 (FR6.1, FR6.2, FR7.1).
  it("has one h1 and Adicionar fonte as its only apricot action, with sources or without", () => {
    setup();
    expectScreenTitle("Rendimentos");
    expectOnlyAccent("add-income-source");
    cleanup();
    setup({ data: { ...DATA, open: [], monthTotalCents: 0 } });
    expectEmptyList("Que tal adicionar o que entra todo mês? Pode ser um salário, por exemplo.");
    expectOnlyAccent("add-income-source");
  });

  it("adds a source, reads the page again and gives the focus back to the button (F1, AC1.1.1)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("add-income-source"));
    await userEvent.type(screen.getByTestId("income-source-name-input"), "Freela");
    await userEvent.type(screen.getByTestId("amount-input"), "80000");
    await userEvent.click(screen.getByTestId("income-source-save"));
    await waitFor(() =>
      expect(props.createAction).toHaveBeenCalledWith({
        name: "Freela",
        defaultCents: 80_000,
        startMonth: "2026-12",
      }),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent("Fonte adicionada.");
    expect(refresh).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId("add-income-source")).toHaveFocus());
  });

  it("puts a refused field's message under it, from the server's reason (AC1.1.3)", async () => {
    const createAction = vi.fn(async (): Promise<ActionResult<IncomeSourceV1>> => ({
      ok: false,
      kind: "validation",
      reason: "incomeSource.limit",
      message: "Você chegou ao limite de 20 fontes. Encerre ou exclua uma antes.",
    }));
    setup({ createAction });
    await userEvent.click(screen.getByTestId("add-income-source"));
    await userEvent.type(screen.getByTestId("income-source-name-input"), "Freela");
    await userEvent.type(screen.getByTestId("amount-input"), "80000");
    await userEvent.click(screen.getByTestId("income-source-save"));
    expect(await screen.findByTestId("income-source-error")).toHaveTextContent(
      "Você chegou ao limite de 20 fontes. Encerre ou exclua uma antes.",
    );
    expect(screen.getByTestId("income-source-name-input")).toHaveValue("Freela");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("changes the amount from this month and ends from a month (F2, F3, AC1.1.4, AC1.1.5)", async () => {
    const props = setup();
    await userEvent.click(screen.getByRole("button", { name: "Ações de Salário" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Mudar valor a partir deste mês" }));
    const amount = screen.getByTestId("amount-input");
    await userEvent.clear(amount);
    await userEvent.type(amount, "350000");
    await userEvent.click(screen.getByTestId("income-source-save"));
    await waitFor(() =>
      expect(props.changeAction).toHaveBeenCalledWith({
        sourceId: SALARIO.sourceId,
        defaultCents: 350_000,
      }),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent(
      "Valor alterado a partir deste mês.",
    );

    await userEvent.click(screen.getByRole("button", { name: "Ações de Salário" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Encerrar a partir de um mês" }));
    fireEvent.change(screen.getByTestId("income-source-end-input"), {
      target: { value: "2027-02" },
    });
    await userEvent.click(screen.getByTestId("income-source-save"));
    await waitFor(() =>
      expect(props.endAction).toHaveBeenCalledWith({
        sourceId: SALARIO.sourceId,
        fromMonth: "2027-02",
      }),
    );
  });

  it("warns before deleting with the text of Q2, and keeps the dialog with a refusal (F4)", async () => {
    const deleteAction = vi
      .fn<IncomeSourcesScreenProps["deleteAction"]>()
      .mockResolvedValueOnce({
        ok: false,
        kind: "not_found",
        reason: "incomeSource.not_found",
        message: "Esta fonte não existe mais.",
      })
      .mockResolvedValueOnce(ok(undefined));
    setup({ deleteAction });
    await userEvent.click(screen.getByRole("button", { name: "Ações de Salário" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Excluir fonte" }));
    const dialog = await screen.findByTestId("income-source-delete-dialog");
    expect(within(dialog).getByRole("heading")).toHaveTextContent("Excluir Salário?");
    expect(within(dialog).getByTestId("income-source-delete-dialog-impact")).toHaveTextContent(
      DELETE_IMPACT,
    );
    await userEvent.click(within(dialog).getByTestId("income-source-delete-dialog-confirm"));
    expect(
      await within(dialog).findByTestId("income-source-delete-dialog-error"),
    ).toHaveTextContent("Esta fonte não existe mais.");
    await userEvent.click(within(dialog).getByTestId("income-source-delete-dialog-confirm"));
    expect(await screen.findByTestId("toast")).toHaveTextContent("Fonte excluída.");
    expect(deleteAction).toHaveBeenLastCalledWith({ sourceId: SALARIO.sourceId });
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
