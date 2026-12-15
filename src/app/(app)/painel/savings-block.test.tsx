// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadSavingsListFor } from "@/app/_server/savings-use-cases";
import type { SavingsBoxV1 } from "@/savings/contracts/savings-port.v1";
import { BlockErrorBoundary } from "@/ui-kit/BlockErrorBoundary/BlockErrorBoundary";
import { BLOCK_MESSAGES, SavingsBlock } from "./blocks";

// Intent 261206, U6 (F8, BR2.4, NFR1.62): the block "Investimentos" reads the boxes in its own
// Suspense and boundary, shows "<n> caixinhas" and the total, or the invitation, and leads to R13.
vi.mock("@/app/_server/savings-use-cases", () => ({ loadSavingsListFor: vi.fn() }));
vi.mock("@/app/_server/card-use-cases", () => ({}));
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
};
const options = {};

const box = (over: Partial<SavingsBoxV1>): SavingsBoxV1 => ({
  boxId: "b1",
  name: "Reserva",
  currentValueCents: 750_000,
  archived: false,
  ...over,
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(loadSavingsListFor).mockReset();
});

describe("SavingsBlock (F8; BR2.4, NFR1.62)", () => {
  it("shows how many boxes not archived there are and their total, leading to R13", async () => {
    vi.mocked(loadSavingsListFor).mockResolvedValue({
      ok: true,
      value: {
        boxes: [
          box({}),
          box({ boxId: "b2", name: "Viagem", currentValueCents: 50_000 }),
          box({ boxId: "b3", name: "Velha", currentValueCents: 0, archived: true }),
        ],
        totalCents: 800_000,
      },
    });
    render(await SavingsBlock({ session, options }));
    expect(screen.getByRole("heading", { name: "Investimentos" })).toHaveClass("type-section");
    // Intent 261214 (FR6.2): the block is one card, and the kitten is not in it (FR6.3).
    expect(screen.getByRole("region", { name: "Investimentos" })).toHaveClass(
      "rounded-card",
      "bg-card",
    );
    expect(screen.queryByTestId("brand-mascot")).not.toBeInTheDocument();
    expect(screen.getByTestId("panel-savings-count")).toHaveTextContent("2 caixinhas");
    expect(screen.getByTestId("panel-savings-total")).toHaveTextContent("R$ 8.000,00");
    expect(screen.getByTestId("panel-savings-open")).toHaveAttribute("href", "/investimentos");
  });

  it("without boxes, invites to create one (BR2.4)", async () => {
    vi.mocked(loadSavingsListFor).mockResolvedValue({
      ok: true,
      value: { boxes: [box({ archived: true, currentValueCents: 0 })], totalCents: 0 },
    });
    render(await SavingsBlock({ session, options }));
    expect(screen.getByTestId("panel-savings-empty")).toHaveTextContent(
      "Crie uma caixinha para separar o que você guarda.",
    );
    expect(screen.getByTestId("panel-savings-open")).toHaveTextContent("Criar caixinha");
  });

  it("shows its own notice with [Tentar de novo] when the read answers a failure", async () => {
    vi.mocked(loadSavingsListFor).mockResolvedValue({
      ok: false,
      error: { code: "NOT_FOUND", reason: "savings.not_found" },
    });
    render(await SavingsBlock({ session, options }));
    expect(screen.getByTestId("block-error-savings")).toHaveTextContent(
      "Não foi possível carregar as caixinhas.",
    );
    expect(screen.getByTestId("block-error-savings-retry")).toHaveTextContent("Tentar de novo");
  });

  it("a block that throws stays inside its boundary; the sibling block still shows", () => {
    function Throwing(): never {
      throw new Error("savings read");
    }
    render(
      <>
        <BlockErrorBoundary message={BLOCK_MESSAGES.savings} block="savings">
          <Throwing />
        </BlockErrorBoundary>
        <BlockErrorBoundary message={BLOCK_MESSAGES.balance} block="balance">
          <p data-testid="balance-ok">Saldo do mês</p>
        </BlockErrorBoundary>
      </>,
    );
    expect(screen.getByTestId("block-error-savings")).toHaveTextContent(BLOCK_MESSAGES.savings);
    expect(screen.getByTestId("balance-ok")).toBeInTheDocument();
  });

  it("is in its own Suspense and boundary on the panel page", () => {
    const page = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "painel", "page.tsx"),
      "utf8",
    );
    const boundary = page.indexOf('block="savings"');
    expect(boundary).toBeGreaterThan(-1);
    const after = page.slice(boundary);
    expect(after.indexOf("<Suspense")).toBeLessThan(after.indexOf("<SavingsBlock"));
  });
});
