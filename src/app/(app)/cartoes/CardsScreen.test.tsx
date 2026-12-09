// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CardInviteV1, CardV1 } from "@/cards/contracts/cards-port.v1";
import { CardsScreen } from "./CardsScreen";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const INVOICE = { invoiceMonth: "2026-12", totalCents: 12_345, status: "open" as const };

const NUBANK: CardV1 = {
  cardId: "c1",
  name: "Nubank",
  closingDay: 5,
  role: "owner",
  share: { status: "active", otherPersonLabel: "Ana" },
  archived: false,
  currentInvoice: INVOICE,
};
const INTER: CardV1 = { ...NUBANK, cardId: "c2", name: "Inter", share: null, archived: true };
const DO_RAFA: CardV1 = {
  ...NUBANK,
  cardId: "c4",
  name: "Do Rafa",
  role: "guest",
  share: { status: "active", otherPersonLabel: "Rafa" },
  currentInvoice: { ...INVOICE, status: "partially-paid" },
};
const INVITE: CardInviteV1 = { cardId: "c9", cardName: "Família", ownerLabel: "Caio" };

const ok = <T,>(value: T) => ({ ok: true as const, value });

function setup(cards: CardV1[] = [NUBANK, INTER, DO_RAFA], invites: CardInviteV1[] = []) {
  const actions = {
    createAction: vi.fn(async (input: { name: string; closingDay: number }) =>
      ok({ ...NUBANK, cardId: "c3", share: null, ...input }),
    ),
    updateAction: vi.fn(async (input: { cardId: string; name: string; closingDay: number }) =>
      ok({ ...NUBANK, ...input }),
    ),
    archiveAction: vi.fn(async () => ok(undefined)),
    restoreAction: vi.fn(async () => ok(undefined)),
    answerAction: vi.fn(async () => ok(undefined)),
    loadGuestsAction: vi.fn(async () =>
      ok([{ personId: "p2", displayName: "Bia", organizerName: "Casa" }]),
    ),
    inviteAction: vi.fn(async () => ok(undefined)),
    cancelAction: vi.fn(async () => ok(undefined)),
    endAction: vi.fn(async () => ok({ endReason: "guest-left" })),
  };
  render(<CardsScreen cards={cards} invites={invites} {...actions} />);
  return actions;
}

beforeEach(() => {
  refresh.mockClear();
});

describe("CardsScreen (R10; intent 261206, U5: F1 to F6)", () => {
  it("shows her cards, the shared ones with the owner's name and the archived ones collapsed", async () => {
    setup();
    const own = screen.getByTestId("card-row-Nubank");
    expect(own).toHaveTextContent("Nubank (seu)");
    expect(own).toHaveTextContent("fecha dia 5");
    expect(own).toHaveTextContent("R$ 123,45");
    expect(screen.getByTestId("card-share-Nubank")).toHaveTextContent("compartilhado com Ana");
    expect(screen.getByTestId("card-invoice-link-Nubank")).toHaveAttribute(
      "href",
      "/cartoes/c1/fatura?mes=2026-12",
    );
    const shared = screen.getByTestId("card-row-Do Rafa");
    expect(shared).toHaveTextContent("Do Rafa (de Rafa)");
    expect(shared).toHaveTextContent("Situação: paga em parte");
    // The guest neither changes nor shares a card of another person.
    expect(within(shared).queryByTestId("card-edit-Do Rafa")).not.toBeInTheDocument();
    expect(within(shared).getByTestId("card-leave-Do Rafa")).toBeInTheDocument();
    expect(screen.queryByTestId("card-restore-Inter")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("cards-archived"));
    expect(screen.getByTestId("card-restore-Inter")).toBeInTheDocument();
  });

  it("creates a card, refusing a day outside 1 to 31, and reads the list again", async () => {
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
    await waitFor(() =>
      expect(actions.createAction).toHaveBeenCalledWith({ name: "Nubank", closingDay: 5 }),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent("Cartão cadastrado.");
    expect(refresh).toHaveBeenCalled();
  });

  it("changes and archives her card", async () => {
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

  it("accepts and refuses the invitations she received, on top of the list", async () => {
    const actions = setup([NUBANK], [INVITE]);
    expect(screen.getByTestId("card-invite-Família")).toHaveTextContent(
      "Caio convidou você para o cartão Família",
    );
    await userEvent.click(screen.getByTestId("card-invite-accept-Família"));
    await waitFor(() =>
      expect(actions.answerAction).toHaveBeenCalledWith({ cardId: "c9", answer: "accept" }),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent("Convite aceito.");
    await userEvent.click(screen.getByTestId("card-invite-refuse-Família"));
    await waitFor(() =>
      expect(actions.answerAction).toHaveBeenCalledWith({ cardId: "c9", answer: "refuse" }),
    );
  });

  it("shows the message of a refused answer and keeps the invitation", async () => {
    const actions = setup([], [INVITE]);
    actions.answerAction.mockResolvedValueOnce({
      ok: false,
      message: "Esse convite já não está esperando resposta.",
    } as never);
    await userEvent.click(screen.getByTestId("card-invite-accept-Família"));
    expect(await screen.findByTestId("cards-error")).toHaveTextContent(
      "Esse convite já não está esperando resposta.",
    );
    expect(refresh).not.toHaveBeenCalled();
    expect(screen.getByTestId("card-invite-Família")).toBeInTheDocument();
  });

  it("lets the guest leave a card after confirming", async () => {
    const actions = setup();
    await userEvent.click(screen.getByTestId("card-leave-Do Rafa"));
    expect(screen.getByTestId("card-leave-confirm-impact")).toHaveTextContent(
      "As compras já lançadas continuam na fatura.",
    );
    await userEvent.click(screen.getByTestId("card-leave-confirm-confirm"));
    await waitFor(() => expect(actions.endAction).toHaveBeenCalledWith({ cardId: "c4" }));
    expect(await screen.findByTestId("toast")).toHaveTextContent("Você saiu do cartão.");
  });

  it("opens the share dialog of her card with whoever shares an organizer with her", async () => {
    const actions = setup([{ ...NUBANK, share: null }]);
    await userEvent.click(screen.getByTestId("card-share-open-Nubank"));
    expect(await screen.findByTestId("share-invite-Bia")).toBeInTheDocument();
    expect(actions.loadGuestsAction).toHaveBeenCalledWith({ cardId: "c1" });
    await userEvent.click(screen.getByTestId("share-invite-Bia"));
    await waitFor(() =>
      expect(actions.inviteAction).toHaveBeenCalledWith({ cardId: "c1", guestPersonId: "p2" }),
    );
  });

  it("shows the unexpected message when the network fails", async () => {
    const actions = setup();
    actions.archiveAction.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await userEvent.click(screen.getByTestId("card-archive-Nubank"));
    expect(await screen.findByTestId("cards-error")).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
  });
});
