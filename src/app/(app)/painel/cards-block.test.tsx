// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadCardListFor } from "@/app/_server/card-use-cases";
import type { CardV1 } from "@/cards/contracts/cards-port.v1";
import { BlockErrorBoundary } from "@/ui-kit/BlockErrorBoundary/BlockErrorBoundary";
import { BLOCK_MESSAGES, CardsBlock, pendingCountLines } from "./blocks";

// Intent 261206, U5 (F1, NFR1.53, NFR3.42): the dashboard block "Cartões" reads its cards in its
// own Suspense and boundary; a failure shows its own notice while the other blocks go on.
vi.mock("@/app/_server/card-use-cases", () => ({ loadCardListFor: vi.fn() }));
vi.mock("@/app/_server/personal-balance-use-cases", () => ({}));
vi.mock("@/app/_server/personal-income-use-cases", () => ({}));
vi.mock("../perfil/rendimentos/actions", () => ({}));
vi.mock("../organizer-actions", () => ({}));
vi.mock("./PanelClient", () => ({ PanelCategories: () => null, PanelOrganizers: () => null }));
vi.mock("./PanelIncomeEntries", () => ({ PanelIncomeEntries: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const session = {
  personId: "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f",
  sessionId: "1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d",
  verifiedEmail: "ana@exemplo.com",
  displayName: "Ana",
};

const card = (over: Partial<CardV1>): CardV1 => ({
  cardId: "c1",
  name: "Nubank",
  closingDay: 5,
  role: "owner",
  share: null,
  archived: false,
  currentInvoice: { invoiceMonth: "2026-12", totalCents: 12_345, status: "open" },
  ...over,
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(loadCardListFor).mockReset();
});

describe("CardsBlock (F1; NFR1.53, NFR3.42)", () => {
  it("lists the active cards with the invoice of the month, without actions", async () => {
    vi.mocked(loadCardListFor).mockResolvedValue({
      ok: true,
      value: [
        card({}),
        card({
          cardId: "c2",
          name: "Do Rafa",
          role: "guest",
          share: { status: "active", otherPersonLabel: "Rafa" },
        }),
        card({ cardId: "c3", name: "Velho", archived: true }),
      ],
    });
    render(await CardsBlock({ session }));
    expect(screen.getByRole("heading", { name: "Cartões" })).toBeInTheDocument();
    expect(screen.getByTestId("card-row-Nubank")).toHaveTextContent("R$ 123,45");
    expect(screen.getByTestId("card-row-Do Rafa")).toHaveTextContent("(de Rafa)");
    expect(screen.queryByTestId("card-row-Velho")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows nothing without an active card", async () => {
    vi.mocked(loadCardListFor).mockResolvedValue({ ok: true, value: [] });
    expect(await CardsBlock({ session })).toBeNull();
  });

  it("shows its own notice when the read answers a failure", async () => {
    vi.mocked(loadCardListFor).mockResolvedValue({
      ok: false,
      error: { code: "NOT_FOUND", reason: "card.not_found" },
    } as never);
    render(await CardsBlock({ session }));
    expect(screen.getByTestId("block-error-cards")).toHaveTextContent(BLOCK_MESSAGES.cards);
  });

  it("a block that throws stays inside its boundary; the sibling block still shows", () => {
    function Throwing(): never {
      throw new Error("cards read");
    }
    render(
      <>
        <BlockErrorBoundary message={BLOCK_MESSAGES.cards} block="cards">
          <Throwing />
        </BlockErrorBoundary>
        <BlockErrorBoundary message={BLOCK_MESSAGES.balance} block="balance">
          <p data-testid="balance-ok">Saldo do mês</p>
        </BlockErrorBoundary>
      </>,
    );
    expect(screen.getByTestId("block-error-cards")).toHaveTextContent(BLOCK_MESSAGES.cards);
    expect(screen.getByTestId("balance-ok")).toBeInTheDocument();
  });

  it("is in its own Suspense and boundary on the panel page", () => {
    const page = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "painel", "page.tsx"),
      "utf8",
    );
    const boundary = page.indexOf('block="cards"');
    expect(boundary).toBeGreaterThan(-1);
    const after = page.slice(boundary);
    expect(after.indexOf("<Suspense")).toBeLessThan(after.indexOf("<CardsBlock"));
  });

  it("counts the card invitations among the Pendências lines", () => {
    expect(pendingCountLines({ toConfirm: 0, refused: 0, waiting: 0, cardInvites: 2 })).toEqual([
      expect.stringContaining("2"),
    ]);
    expect(pendingCountLines({ toConfirm: 0, refused: 0, waiting: 0, cardInvites: 0 })).toEqual([]);
  });
});
