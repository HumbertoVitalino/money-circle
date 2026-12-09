// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { CardV1 } from "@/cards/contracts/cards-port.v1";
import { CardShareDialog, type CardShareDialogProps, SHARE_TEXTS } from "./CardShareDialog";

// Intent 261206, U5 (R11; F4, F6; BR2.1 to BR2.5; NFR2.36).
const CARD: CardV1 = {
  cardId: "c1",
  name: "Nubank",
  closingDay: 5,
  role: "owner",
  share: null,
  archived: false,
  currentInvoice: { invoiceMonth: "2026-12", totalCents: 0, status: "open" },
};

const ok = <T,>(value: T) => ({ ok: true as const, value });

function setup(overrides: Partial<CardShareDialogProps> = {}) {
  const props: CardShareDialogProps = {
    card: CARD,
    loadGuests: vi.fn(async () =>
      ok([
        { personId: "p2", displayName: "Bia", organizerName: "Casa" },
        { personId: "p3", displayName: "Caio", organizerName: "Viagem" },
      ]),
    ),
    invite: vi.fn(async () => ok(undefined)),
    cancel: vi.fn(async () => ok(undefined)),
    end: vi.fn(async () => ok(undefined)),
    onChanged: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<CardShareDialog {...props} />);
  return props;
}

describe("CardShareDialog", () => {
  it("lists who shares an organizer with the owner, with the organizer's name, and invites", async () => {
    const props = setup();
    const guests = await screen.findByTestId("share-guests");
    expect(guests).toHaveTextContent("BiaCasa");
    expect(guests).toHaveTextContent("CaioViagem");
    expect(guests).not.toHaveTextContent("@");
    await userEvent.click(screen.getByTestId("share-invite-Bia"));
    await waitFor(() => expect(props.invite).toHaveBeenCalledWith("c1", "p2"));
    expect(props.onChanged).toHaveBeenCalledWith(SHARE_TEXTS.invited);
    expect(props.onClose).toHaveBeenCalled();
  });

  it("says to share an organizer first when nobody is eligible", async () => {
    setup({ loadGuests: vi.fn(async () => ok([])) });
    expect(await screen.findByTestId("share-no-eligible")).toHaveTextContent(
      SHARE_TEXTS.noEligible,
    );
  });

  it("keeps the dialog open with the message of a refused invitation", async () => {
    const props = setup({
      invite: vi.fn(async () => ({ ok: false as const, message: "Não encontrado." })),
    });
    await userEvent.click(await screen.findByTestId("share-invite-Bia"));
    expect(await screen.findByTestId("share-error")).toHaveTextContent("Não encontrado.");
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it("cancels an invitation still waiting, without reading the guests", async () => {
    const props = setup({
      card: { ...CARD, share: { status: "invited", otherPersonLabel: "Bia" } },
    });
    expect(screen.getByTestId("share-invited")).toHaveTextContent("Convite enviado para Bia");
    expect(props.loadGuests).not.toHaveBeenCalled();
    await userEvent.click(screen.getByTestId("share-cancel-invite"));
    await waitFor(() => expect(props.cancel).toHaveBeenCalledWith("c1"));
    expect(props.onChanged).toHaveBeenCalledWith(SHARE_TEXTS.cancelled);
  });

  it("stops an active share only after confirming", async () => {
    const props = setup({
      card: { ...CARD, share: { status: "active", otherPersonLabel: "Bia" } },
    });
    expect(screen.getByTestId("share-active")).toHaveTextContent("Compartilhado com Bia");
    await userEvent.click(screen.getByTestId("share-end"));
    expect(props.end).not.toHaveBeenCalled();
    expect(screen.getByTestId("share-end-confirm-impact")).toHaveTextContent(
      "Bia deixa de usar o cartão.",
    );
    await userEvent.click(screen.getByTestId("share-end-confirm-confirm"));
    await waitFor(() => expect(props.end).toHaveBeenCalledWith("c1"));
    expect(props.onChanged).toHaveBeenCalledWith(SHARE_TEXTS.ended);
  });
});
