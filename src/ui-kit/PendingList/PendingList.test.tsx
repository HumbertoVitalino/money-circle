// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectEmptyList } from "@/testing/screen-expectations";
import { expectOnlyAccent } from "@/testing/sheet-expectations";
import {
  monthsText,
  PENDING_EMPTY,
  type PendingExpenseItem,
  PendingList,
  type PendingListProps,
  pendingAmount,
  SHOWING_LATEST,
  waitingText,
} from "./PendingList";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// Intent 261206, U4 (R7, F8, BR6.1 to BR6.6, interaction-spec "PendingList").
const bike: PendingExpenseItem = {
  transactionId: "t-bike",
  organizerId: "o-casa",
  organizerName: "Casa",
  description: "Conserto bicicleta",
  categoryName: null,
  amountCents: 9_000,
  occurredOn: "2026-12-11",
  authorLabel: "Ana",
  ownerLabel: "Rafa",
  installment: null,
  recurring: false,
};
const clothes: PendingExpenseItem = {
  ...bike,
  transactionId: "t-roupa",
  description: "Roupa",
  amountCents: 20_000,
  occurredOn: "2026-12-08",
  installment: { number: 1, count: 3 },
};

function setup(overrides: Partial<PendingListProps> = {}) {
  const props: PendingListProps = {
    toConfirm: [bike],
    refused: [clothes],
    waiting: [
      {
        organizerId: "o-viagem",
        organizerName: "Viagem",
        months: ["2026-12"],
        missing: ["consent"],
      },
    ],
    onConfirm: vi.fn(async () => ({ ok: true as const, message: "Gasto confirmado." })),
    onRefuse: vi.fn(async () => ({ ok: true as const, message: "Gasto recusado." })),
    onResolveRefused: vi.fn(async () => ({ ok: true as const, message: "Alterações salvas." })),
    onDelete: vi.fn(async () => ({ ok: true as const, message: "Compra excluída." })),
    onOpenSplit: vi.fn(async () => null),
    focusTitle: vi.fn(),
    ...overrides,
  };
  render(<PendingList {...props} />);
  return props;
}

describe("PendingList", () => {
  it("shows the three sections with the organizer, the amount, who launched and when (BR6.1)", () => {
    setup();
    const confirm = screen.getByTestId("pending-confirm-item");
    expect(within(confirm).getByTestId("pending-organizer")).toHaveTextContent("Casa");
    expect(within(confirm).getByTestId("pending-amount")).toHaveTextContent("R$ 90,00");
    expect(confirm).toHaveTextContent(
      "lançado por Ana em 11/12, só seu, aguardando sua confirmação",
    );
    const refused = screen.getByTestId("pending-refused-item");
    expect(within(refused).getByTestId("pending-amount")).toHaveTextContent(
      "3 parcelas de R$ 200,00",
    );
    expect(refused).toHaveTextContent("recusado por Rafa, lançado por você em 08/12");
    expect(screen.getByTestId("pending-waiting-item")).toHaveTextContent(
      "Viagem: falta o seu consentimento em dezembro",
    );
    expect(screen.queryByText(SHOWING_LATEST)).not.toBeInTheDocument();
  });

  it("confirms an item, announces it and moves the focus to the next one", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("pending-confirm"));
    expect(props.onConfirm).toHaveBeenCalledWith(bike);
    await waitFor(() =>
      expect(screen.getByTestId("pending-announce")).toHaveTextContent("Gasto confirmado."),
    );
    expect(screen.queryByTestId("pending-confirm-item")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Roupa" })).toHaveFocus();
  });

  it("asks before refusing, naming who will choose (R7)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("pending-refuse"));
    expect(screen.getByTestId("pending-refuse-dialog-impact")).toHaveTextContent(
      "Ana vai escolher o que fazer com ele.",
    );
    await userEvent.click(screen.getByTestId("pending-refuse-dialog-confirm"));
    await waitFor(() => expect(props.onRefuse).toHaveBeenCalledWith(bike));
  });

  it("decides a refused expense: Fica só minha, Dividir or Apagar a whole purchase", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("pending-split"));
    expect(props.onResolveRefused).toHaveBeenCalledWith(clothes, "split");
    cleanupAndSetup();
    await userEvent.click(screen.getByTestId("pending-delete"));
    expect(screen.getByTestId("pending-delete-dialog-impact")).toHaveTextContent(
      "As 3 parcelas somem de todos os meses.",
    );
  });

  it("keeps the item with the message and [Tentar de novo] when an action fails", async () => {
    const onConfirm = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, message: "Não deu certo. Código: c-1" })
      .mockResolvedValueOnce({ ok: true, message: "Gasto confirmado." });
    setup({ onConfirm });
    await userEvent.click(screen.getByTestId("pending-confirm"));
    expect(await screen.findByTestId("pending-failed")).toHaveTextContent(
      "Não deu certo. Código: c-1",
    );
    expect(screen.getByTestId("pending-confirm-item")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("pending-retry"));
    await waitFor(() =>
      expect(screen.queryByTestId("pending-confirm-item")).not.toBeInTheDocument(),
    );
    expect(onConfirm).toHaveBeenCalledTimes(2);
  });

  it("leads to the income when it is missing and opens the Divisão for a consent (BR6.3)", async () => {
    const props = setup({
      waiting: [
        {
          organizerId: "o-casa",
          organizerName: "Casa",
          months: ["2026-11", "2026-12"],
          missing: ["income", "consent"],
        },
      ],
    });
    expect(screen.getByTestId("pending-waiting-item")).toHaveTextContent(
      "Casa: falta a sua renda e o seu consentimento em novembro e dezembro",
    );
    expect(screen.getByTestId("pending-open-income")).toHaveAttribute(
      "href",
      "/perfil/rendimentos",
    );
    await userEvent.click(screen.getByTestId("pending-open-split"));
    expect(props.onOpenSplit).toHaveBeenCalledWith("o-casa");
  });

  it("empty: Nada esperando por você with [Voltar ao painel]", () => {
    setup({ toConfirm: [], refused: [], waiting: [] });
    expect(screen.getByTestId("pending-empty")).toHaveTextContent(PENDING_EMPTY);
    expect(screen.getByTestId("pending-back-to-panel")).toHaveAttribute("href", "/painel");
    // Intent 261214 (FR7.1, FR6.2): the kitten asleep and the same way back, the only apricot.
    expectEmptyList(PENDING_EMPTY);
    expectOnlyAccent("pending-back-to-panel");
  });

  it("with items, no action is apricot and no kitten shows (intent 261214, FR6.2)", () => {
    setup();
    expect(document.querySelectorAll(".bg-accent")).toHaveLength(0);
    expect(screen.queryByTestId("brand-mascot")).not.toBeInTheDocument();
  });

  it("says it shows the 100 most recent when a list reached the limit (BR6.6)", () => {
    setup({ truncated: { toConfirm: true, refused: false } });
    expect(screen.getAllByText(SHOWING_LATEST)).toHaveLength(1);
  });
});

describe("PendingList card invitations (intent 261206, U5: F5, BR2.3)", () => {
  const invite = { cardId: "card-1", cardName: "Nubank", ownerLabel: "Rafa" };
  const empty = { toConfirm: [], refused: [], waiting: [] };

  it("shows the invitation alone, so the list is not empty", () => {
    setup({ ...empty, cardInvites: [invite], onAnswerCardInvite: vi.fn() });
    expect(screen.queryByTestId("pending-empty")).not.toBeInTheDocument();
    expect(screen.getByTestId("pending-card-invite")).toHaveTextContent(
      "Rafa convidou você para o cartão Nubank",
    );
  });

  it("accepts an invitation and removes it, then shows the empty state", async () => {
    const onAnswerCardInvite = vi.fn(async () => ({
      ok: true as const,
      message: "Convite aceito.",
    }));
    setup({ ...empty, cardInvites: [invite], onAnswerCardInvite });
    await userEvent.click(screen.getByTestId("pending-card-invite-accept"));
    expect(onAnswerCardInvite).toHaveBeenCalledWith(invite, "accept");
    await waitFor(() =>
      expect(screen.queryByTestId("pending-card-invite")).not.toBeInTheDocument(),
    );
    expect(screen.getByTestId("pending-empty")).toHaveTextContent(PENDING_EMPTY);
  });

  it("keeps a refused answer with its message", async () => {
    const onAnswerCardInvite = vi.fn(async () => ({
      ok: false as const,
      message: "Esse convite já não está esperando resposta.",
    }));
    setup({ ...empty, cardInvites: [invite], onAnswerCardInvite });
    await userEvent.click(screen.getByTestId("pending-card-invite-refuse"));
    expect(onAnswerCardInvite).toHaveBeenCalledWith(invite, "refuse");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Esse convite já não está esperando resposta.",
    );
    expect(screen.getByTestId("pending-card-invite")).toBeInTheDocument();
  });
});

function cleanupAndSetup() {
  document.body.innerHTML = "";
  setup();
}

describe("pending texts", () => {
  it("writes the amounts, the months and what is missing", () => {
    expect(pendingAmount({ amountCents: 20_000, installment: null })).toMatch(/^R\$\s200,00$/);
    expect(monthsText(["2026-10", "2026-11", "2026-12"])).toBe("outubro, novembro e dezembro");
    expect(monthsText(["2026-12"])).toBe("dezembro");
    expect(
      waitingText({
        organizerId: "o",
        organizerName: null,
        months: ["2026-01"],
        missing: ["income"],
      }),
    ).toBe("Organizador: falta a sua renda em janeiro");
  });
});
