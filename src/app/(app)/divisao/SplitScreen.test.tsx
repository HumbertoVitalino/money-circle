// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SplitPageData } from "@/app/_server/income-split-use-cases";
import type { SplitView } from "@/income-split/application/read-split";
import type { ActionResult } from "../app-handlers";
import { SplitScreen, type SplitScreenProps, splitHref } from "./SplitScreen";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// T8 (F1, F2, F6), BR19.6, BR20.10–BR20.12, NFR8.6: the Divisão screen around the IncomeDialog
// and the SplitPanel, with the month in the address and "Parar de usar minha renda".

const ORGANIZER = {
  organizerId: "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
  name: "Casa",
  kind: "shared" as const,
  activeMemberCount: 2,
};

function view(month: string, overrides: Partial<SplitView> = {}): SplitView {
  return {
    organizerId: ORGANIZER.organizerId,
    month,
    currentMonth: "2026-12",
    status: "complete",
    splitTotalCents: 320_000,
    activeMemberCount: 2,
    members: [
      {
        membershipId: "m-ana",
        label: "Ana",
        isMe: false,
        reported: true,
        amountCents: null,
        proportionBasisPoints: 6_000,
        shareCents: 192_000,
      },
      {
        membershipId: "m-rafa",
        label: "Rafa",
        isMe: true,
        reported: true,
        amountCents: 400_000,
        proportionBasisPoints: 4_000,
        shareCents: 128_000,
      },
    ],
    missingText: null,
    frozenText: null,
    me: {
      membershipId: "m-rafa",
      incomeCents: 400_000,
      suggestedCents: 400_000,
      suggested: false,
      visibility: "proportion",
      hasConsent: true,
      deductionWarning: true,
      changeWarning: null,
      frozenReason: null,
    },
    ...overrides,
  };
}

function page(v: SplitView = view("2026-12")): SplitPageData {
  return { organizer: ORGANIZER, organizers: [ORGANIZER], view: v };
}

const ok = <T,>(value: T): ActionResult<T> => ({ ok: true, value });

function setup(overrides: Partial<SplitScreenProps> = {}, initial = page()) {
  const props: SplitScreenProps = {
    initial,
    loadMonth: vi.fn(async ({ month }: { organizerId: string; month: string }) => ok(view(month))),
    saveIncome: vi.fn(async () => ok({})),
    chooseVisibility: vi.fn(async () => ok({})),
    withdrawConsent: vi.fn(async () => ok({})),
    ...overrides,
  };
  render(<SplitScreen {...props} />);
  return props;
}

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("SplitScreen (T8)", () => {
  it("shows the Divisão tab current, the caller's income card and the split of the month (AC5.4.1)", () => {
    setup();
    expect(screen.getByTestId("tab-split")).toHaveAttribute("aria-current", "page");
    expect(screen.getByTestId("organizer-name")).toHaveTextContent("Casa");
    expect(screen.getByTestId("income-card")).toHaveTextContent("Sua renda de dezembro");
    expect(screen.getByTestId("income-card-amount")).toHaveTextContent("R$ 4.000,00");
    expect(screen.getByTestId("income-card-visibility")).toHaveTextContent(
      "Visível: só a proporção",
    );
    expect(screen.getByTestId("income-open")).toHaveTextContent("Editar");
    expect(screen.getByTestId("split-panel")).toHaveAttribute("data-status", "complete");
    expect(screen.getByTestId("split-total")).toHaveTextContent("R$ 3.200,00");
  });

  it("without an income: 'não informada', Informar, the suggestion, and saving reads the month again (AC5.1.1, AC5.2.1)", async () => {
    const initial = page(
      view("2026-12", {
        status: "missing",
        missingText: "Falta a renda de dezembro de Rafa",
        me: {
          ...view("2026-12").me,
          incomeCents: null,
          suggestedCents: 380_000,
          suggested: true,
          hasConsent: false,
        },
      }),
    );
    const props = setup({}, initial);
    expect(screen.getByTestId("income-card-amount")).toHaveTextContent("não informada");
    expect(screen.queryByTestId("income-withdraw")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("income-open"));
    const dialog = await screen.findByTestId("income-dialog");
    expect(within(dialog).getByTestId("amount-input")).toHaveValue("3.800,00");
    await userEvent.click(within(dialog).getByTestId("income-consent"));
    await userEvent.click(within(dialog).getByTestId("income-save"));
    await waitFor(() =>
      expect(props.saveIncome).toHaveBeenCalledWith({
        organizerId: ORGANIZER.organizerId,
        month: "2026-12",
        amountCents: 380_000,
        visibility: "proportion",
        acceptConsent: true,
      }),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent("Renda salva.");
    expect(props.loadMonth).toHaveBeenCalledWith({
      organizerId: ORGANIZER.organizerId,
      month: "2026-12",
    });
    // The month is read again in place: the card stays and keeps the focus (NFR8.6).
    expect(screen.queryByTestId("loading-state")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("income-open")).toHaveFocus());
  });

  it("shows the server message in the dialog when saving is refused, without Tentar de novo", async () => {
    const saveIncome = vi.fn(async (): Promise<ActionResult<unknown>> => ({
      ok: false,
      kind: "validation",
      reason: "income.frozen",
      message: "Esta divisão foi guardada e não muda mais",
    }));
    setup({ saveIncome });
    await userEvent.click(screen.getByTestId("income-open"));
    const dialog = await screen.findByTestId("income-dialog");
    await userEvent.clear(within(dialog).getByTestId("amount-input"));
    await userEvent.type(within(dialog).getByTestId("amount-input"), "4100");
    await userEvent.click(within(dialog).getByTestId("income-save"));
    expect(await within(dialog).findByTestId("income-error")).toHaveTextContent(
      "Esta divisão foi guardada e não muda mais",
    );
    expect(within(dialog).queryByTestId("income-retry")).not.toBeInTheDocument();
    expect(screen.queryByTestId("toast")).not.toBeInTheDocument();
  });

  it("asks for confirmation before 'Parar de usar minha renda' and withdraws the consent (F6)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("income-withdraw"));
    const dialog = await screen.findByTestId("withdraw-dialog");
    expect(within(dialog).getByTestId("withdraw-dialog-impact")).toHaveTextContent(
      "Os meses já fechados ficam guardados como estão.",
    );
    // Cancelar keeps everything as it was.
    await userEvent.click(within(dialog).getByTestId("withdraw-dialog-cancel"));
    expect(props.withdrawConsent).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByTestId("withdraw-dialog")).not.toBeInTheDocument());
    expect(screen.getByTestId("income-withdraw")).toHaveFocus();

    await userEvent.click(screen.getByTestId("income-withdraw"));
    await userEvent.click(await screen.findByTestId("withdraw-dialog-confirm"));
    await waitFor(() =>
      expect(props.withdrawConsent).toHaveBeenCalledWith({ organizerId: ORGANIZER.organizerId }),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent(
      "Sua renda não é mais usada neste organizador.",
    );
    expect(props.loadMonth).toHaveBeenCalled();
    // The withdraw button goes away with the consent: the focus goes to the income card.
    await waitFor(() => expect(screen.getByTestId("income-open")).toHaveFocus());
  });

  it("keeps the confirmation open with the message when the withdrawal fails", async () => {
    const withdrawConsent = vi
      .fn<SplitScreenProps["withdrawConsent"]>()
      .mockResolvedValueOnce({ ok: false, kind: "not_found", message: "Não encontrado." })
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));
    setup({ withdrawConsent });
    await userEvent.click(screen.getByTestId("income-withdraw"));
    await userEvent.click(await screen.findByTestId("withdraw-dialog-confirm"));
    expect(await screen.findByTestId("withdraw-dialog-error")).toHaveTextContent("Não encontrado.");
    await userEvent.click(screen.getByTestId("withdraw-dialog-confirm"));
    await waitFor(() =>
      expect(screen.getByTestId("withdraw-dialog-error")).toHaveTextContent(
        "Algo deu errado. Tente de novo.",
      ),
    );
    expect(screen.queryByTestId("toast")).not.toBeInTheDocument();
  });

  it("loads the previous month in place, keeps it in the address and shows it frozen (BR19.6, BR20.9)", async () => {
    let answer: (value: ActionResult<SplitView>) => void = () => {};
    const loadMonth = vi.fn(
      () => new Promise<ActionResult<SplitView>>((resolve) => (answer = resolve)),
    );
    setup({ loadMonth });
    await userEvent.click(screen.getByTestId("month-previous"));
    expect(screen.getByTestId("loading-state")).toBeInTheDocument();
    expect(window.location.search).toBe("?mes=2026-11");
    expect(loadMonth).toHaveBeenCalledWith({
      organizerId: ORGANIZER.organizerId,
      month: "2026-11",
    });
    answer(
      ok(
        view("2026-11", {
          status: "frozen",
          frozenText: "Divisão guardada quando um membro saiu",
          me: {
            ...view("2026-11").me,
            frozenReason: "Esta divisão foi guardada quando um membro saiu e não muda mais",
          },
        }),
      ),
    );
    expect(await screen.findByRole("note")).toHaveTextContent(
      "Divisão guardada quando um membro saiu",
    );
    expect(screen.getByTestId("income-card")).toHaveTextContent("Sua renda de novembro");
    expect(screen.getByTestId("tab-transactions")).toHaveAttribute("href", "/inicio?mes=2026-11");
    await userEvent.click(screen.getByTestId("income-open"));
    expect(await screen.findByTestId("income-frozen")).toHaveTextContent("não muda mais");
  });

  it("shows the failure with Tentar de novo, and not found once the person is no longer a member", async () => {
    const loadMonth = vi
      .fn<SplitScreenProps["loadMonth"]>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(ok(view("2026-11")))
      .mockResolvedValueOnce({ ok: false, kind: "not_found", message: "Não encontrado." });
    setup({ loadMonth });
    await userEvent.click(screen.getByTestId("month-previous"));
    expect(await screen.findByTestId("error-state")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("retry-button"));
    await waitFor(() => expect(screen.getByTestId("split-panel")).toBeInTheDocument());
    expect(loadMonth).toHaveBeenNthCalledWith(2, {
      organizerId: ORGANIZER.organizerId,
      month: "2026-11",
    });
    await userEvent.click(screen.getByTestId("month-previous"));
    expect(await screen.findByTestId("empty-state")).toHaveTextContent("Não encontrado.");
    expect(screen.queryByTestId("income-card")).not.toBeInTheDocument();
  });

  it("writes the plain address for the current month and ?mes for another", () => {
    expect(splitHref("2026-12", "2026-12")).toBe("/divisao");
    expect(splitHref("2026-10", "2026-12")).toBe("/divisao?mes=2026-10");
  });
});
