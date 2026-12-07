// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { IncomeSourcesData } from "@/app/_server/personal-income-use-cases";
import type { IncomeSourceV1 } from "@/personal-income/contracts/personal-income-port.v1";
import type { ActionResult } from "../../app-handlers";
import {
  DELETE_IMPACT,
  IncomeSourcesScreen,
  type IncomeSourcesScreenProps,
} from "./IncomeSourcesScreen";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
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

function setup(overrides: Partial<IncomeSourcesScreenProps> = {}) {
  const props: IncomeSourcesScreenProps = {
    data: DATA,
    createAction: vi.fn(async () => ok(SALARIO)),
    changeAction: vi.fn(async () => ok(SALARIO)),
    endAction: vi.fn(async () => ok(undefined)),
    deleteAction: vi.fn(async () => ok(undefined)),
    ...overrides,
  };
  render(<IncomeSourcesScreen {...props} />);
  return props;
}

afterEach(() => {
  refresh.mockReset();
});

describe("IncomeSourcesScreen (R3)", () => {
  it("shows Rendimentos with the way back to Perfil and the list of sources", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1, name: "Rendimentos" })).toBeInTheDocument();
    expect(screen.getByTestId("back-link")).toHaveAttribute("href", "/perfil");
    expect(screen.getByTestId("income-source-row-Salário")).toHaveTextContent("desde out/2026");
  });

  it("adds a source, reads the page again and gives the focus back to the button (F1, AC1.1.1)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("add-income-source"));
    await userEvent.type(screen.getByTestId("income-source-name-input"), "Freela");
    await userEvent.type(screen.getByTestId("amount-input"), "800");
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
    await userEvent.type(screen.getByTestId("amount-input"), "800");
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
    await userEvent.type(amount, "3500");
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
