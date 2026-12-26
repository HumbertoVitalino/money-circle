// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SplitPageData } from "@/app/_server/income-split-use-cases";
import type { SplitView } from "@/income-split/application/read-split";
import { expectScreenTitle } from "@/testing/screen-expectations";
import { expectOnlyAccent } from "@/testing/sheet-expectations";
import type { ActionResult } from "../app-handlers";
import { SplitScreen, type SplitScreenProps, splitHref } from "./SplitScreen";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// R8 of intent 261206 U1 (F6–F9; BR2.3, BR3.1–BR3.3; AC1.2.1–AC1.2.5), BR19.6: the Divisão from
// the profile income, with the consent, the visibility, the month in the address and "Parar de
// usar minha renda nesta Divisão". There is no income to type here any more.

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
    splitTotalCents: 100_000,
    activeMemberCount: 2,
    members: [
      {
        membershipId: "m-ana",
        label: "Ana",
        isMe: false,
        ready: true,
        missingReason: null,
        incomeCents: null,
        proportionBasisPoints: 4_000,
        shareCents: 40_000,
      },
      {
        membershipId: "m-rafa",
        label: "Rafa",
        isMe: true,
        ready: true,
        missingReason: null,
        incomeCents: 600_000,
        proportionBasisPoints: 6_000,
        shareCents: 60_000,
      },
    ],
    missingText: null,
    keepRecordingText: null,
    frozenText: null,
    me: {
      membershipId: "m-rafa",
      incomeCents: 600_000,
      visibility: "proportion",
      hasConsent: true,
      deductionWarning: true,
      noIncomeText: null,
      frozenReason: null,
    },
    ...overrides,
  };
}

function waiting(month = "2026-12"): SplitView {
  const base = view(month);
  return view(month, {
    status: "missing",
    missingText: "Falta o consentimento de Rafa.",
    keepRecordingText: "Os gastos continuam sendo registrados.",
    members: base.members.map((m) =>
      m.isMe
        ? {
            ...m,
            ready: false,
            missingReason: "no-consent",
            proportionBasisPoints: null,
            shareCents: null,
          }
        : { ...m, proportionBasisPoints: null, shareCents: null },
    ),
    me: { ...base.me, hasConsent: false },
  });
}

function page(v: SplitView = view("2026-12")): SplitPageData {
  return { organizer: ORGANIZER, organizers: [ORGANIZER], view: v };
}

const ok = <T,>(value: T): ActionResult<T> => ({ ok: true, value });

function setup(overrides: Partial<SplitScreenProps> = {}, initial = page()) {
  const props: SplitScreenProps = {
    initial,
    loadMonth: vi.fn(async ({ month }: { organizerId: string; month: string }) => ok(view(month))),
    giveConsent: vi.fn(async () => ok({ created: true })),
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

describe("SplitScreen (R8)", () => {
  it("intent 261214: has one h1, Divisão, with and without the switcher (FR6.1)", () => {
    setup();
    expectScreenTitle("Divisão");
    cleanup();
    setup({ switcher: <button>Casa</button> });
    expectScreenTitle("Divisão");
    expect(screen.queryByTestId("organizer-name")).not.toBeInTheDocument();
  });

  it("intent 261214: Aceitar is the only apricot action, and none is left with the consent (FR6.2)", () => {
    setup({}, page(waiting()));
    expectOnlyAccent("split-consent-accept");
    cleanup();
    setup();
    expect(document.querySelectorAll(".bg-accent")).toHaveLength(0);
  });

  it("shows the tab, the profile income of the month and the computed split (AC1.2.1)", () => {
    setup();
    expect(screen.getByTestId("tab-split")).toHaveAttribute("aria-current", "page");
    expect(screen.getByTestId("organizer-name")).toHaveTextContent("Casa");
    expect(screen.getByTestId("income-card")).toHaveTextContent("Sua renda no perfil em dezembro");
    expect(screen.getByTestId("income-card-amount")).toHaveTextContent("R$ 6.000,00");
    expect(screen.getByTestId("income-card-link")).toHaveAttribute("href", "/perfil/rendimentos");
    expect(screen.queryByTestId("income-open")).not.toBeInTheDocument();
    expect(screen.getByTestId("split-panel")).toHaveAttribute("data-status", "complete");
    const rows = screen.getAllByTestId("split-member");
    expect(rows[1]).toHaveTextContent("60,0%");
    expect(rows[1]).toHaveTextContent("R$ 600,00");
    expect(screen.getByTestId("split-visibility-proportion")).toBeChecked();
  });

  it("waiting: who is missing, that expenses go on, and the consent with its text (AC1.2.2, AC1.2.3, AC1.2.5)", async () => {
    const props = setup(
      {
        loadMonth: vi.fn(async ({ month }: { organizerId: string; month: string }) =>
          ok(view(month)),
        ),
      },
      page(waiting()),
    );
    expect(screen.getByTestId("split-missing")).toHaveTextContent("Falta o consentimento de Rafa.");
    expect(screen.getByTestId("split-keep-recording")).toHaveTextContent(
      "Os gastos continuam sendo registrados.",
    );
    expect(screen.getByTestId("split-consent-text")).toHaveTextContent(
      "Para dividir os gastos da Casa pela renda",
    );
    expect(screen.queryByTestId("income-withdraw")).not.toBeInTheDocument();

    await userEvent.click(screen.getByTestId("split-consent-accept"));
    await waitFor(() =>
      expect(props.giveConsent).toHaveBeenCalledWith({ organizerId: ORGANIZER.organizerId }),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent(
      "Sua renda do perfil passa a contar nesta Divisão.",
    );
    // The month is read again in place, without the loading state.
    expect(props.loadMonth).toHaveBeenCalledWith({
      organizerId: ORGANIZER.organizerId,
      month: "2026-12",
    });
    expect(screen.queryByTestId("loading-state")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId("split-panel")).toHaveAttribute("data-status", "complete"),
    );
  });

  it("without a source in the month: R$ 0,00 and the way to Perfil > Rendimentos (F6)", () => {
    setup(
      {},
      page(
        view("2026-12", {
          me: {
            ...view("2026-12").me,
            incomeCents: 0,
            noIncomeText: "Você ainda não tem renda no perfil para dezembro",
          },
        }),
      ),
    );
    expect(screen.getByTestId("income-card-amount")).toHaveTextContent("R$ 0,00");
    expect(screen.getByTestId("split-no-income")).toHaveTextContent(
      "Você ainda não tem renda no perfil para dezembro.",
    );
    expect(screen.getByTestId("split-income-link")).toHaveAttribute("href", "/perfil/rendimentos");
  });

  // Intent 261220 (FR6.2, FR6.3): while it waits, how it is divided and the button of her own part.
  it("waiting: explains the split and highlights only what is missing from her", () => {
    const noIncome = { noIncomeText: "Você ainda não tem renda no perfil para dezembro" };
    const still = waiting();
    setup({}, page({ ...still, me: { ...still.me, ...noIncome, hasConsent: true } }));
    expect(screen.getByTestId("split-explanation")).toHaveTextContent(
      "A conta é dividida na proporção do que cada um recebe.",
    );
    expect(screen.getByTestId("split-income-link")).toHaveTextContent("Informar minha renda");
    expectOnlyAccent("split-income-link");
    cleanup();
    setup({}, page({ ...still, me: { ...still.me, ...noIncome } }));
    expect(screen.getByTestId("split-income-link")).toBeInTheDocument();
    expectOnlyAccent("split-consent-accept");
    cleanup();
    setup();
    expect(screen.queryByTestId("split-explanation")).not.toBeInTheDocument();
  });

  it("keeps the server's refusal of the consent in text, with no toast", async () => {
    const giveConsent = vi.fn(async (): Promise<ActionResult<unknown>> => ({
      ok: false,
      kind: "not_found",
      message: "Não encontrado.",
    }));
    setup({ giveConsent }, page(waiting()));
    await userEvent.click(screen.getByTestId("split-consent-accept"));
    expect(await screen.findByTestId("split-consent-error")).toHaveTextContent("Não encontrado.");
    expect(screen.queryByTestId("toast")).not.toBeInTheDocument();
  });

  it("changes the visibility and reads the month again (F8)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("split-visibility-amount"));
    await waitFor(() =>
      expect(props.chooseVisibility).toHaveBeenCalledWith({
        organizerId: ORGANIZER.organizerId,
        visibility: "amount",
      }),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent("Preferência salva.");
    expect(props.loadMonth).toHaveBeenCalled();
  });

  it("asks for confirmation before withdrawing the consent, then gives the focus to Aceitar (F9)", async () => {
    const loadMonth = vi.fn(async () => ok(waiting()));
    const props = setup({ loadMonth });
    await userEvent.click(screen.getByTestId("income-withdraw"));
    const dialog = await screen.findByTestId("withdraw-dialog");
    expect(within(dialog).getByTestId("withdraw-dialog-impact")).toHaveTextContent(
      "Sua renda no perfil não muda.",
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
    // The withdraw button goes away with the consent: the focus goes to "Aceitar".
    await waitFor(() => expect(screen.getByTestId("split-consent-accept")).toHaveFocus());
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

  it("loads the previous month in place, keeps it in the address and shows it frozen (BR19.6, BR2.6)", async () => {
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
    expect(screen.getByTestId("income-card")).toHaveTextContent("Sua renda no perfil em novembro");
    expect(screen.getByTestId("income-frozen")).toHaveTextContent("não muda mais");
    expect(screen.getByTestId("tab-transactions")).toHaveAttribute("href", "/inicio?mes=2026-11");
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
