// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadBenefitsFor } from "@/app/_server/benefits-use-cases";
import type { BenefitV1 } from "@/benefits/contracts/benefits-port.v1";
import { BlockErrorBoundary } from "@/ui-kit/BlockErrorBoundary/BlockErrorBoundary";
import { BenefitsBlock, BLOCK_MESSAGES } from "./blocks";

// Intent 261206, U7 (F9; BR1.4, BR1.8, NFR1.70): the block "VR/VA" reads the benefits in its own
// Suspense and boundary, shows the name and the balance of each one not archived (the negative one
// with the sign and "(negativo)"), or the invitation, and leads to R14.
vi.mock("@/app/_server/benefits-use-cases", () => ({ loadBenefitsFor: vi.fn() }));
vi.mock("@/app/_server/savings-use-cases", () => ({}));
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

const benefit = (over: Partial<BenefitV1>): BenefitV1 => ({
  benefitId: "b1",
  kind: "vr",
  name: "VR",
  archived: false,
  balanceCents: 32_000,
  ...over,
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(loadBenefitsFor).mockReset();
});

describe("BenefitsBlock (F9; BR1.8, NFR1.70)", () => {
  it("shows the name and the balance of each benefit not archived, leading to R14", async () => {
    vi.mocked(loadBenefitsFor).mockResolvedValue({
      ok: true,
      value: [
        benefit({}),
        benefit({ benefitId: "b2", kind: "va", name: "Alelo", balanceCents: -5_000 }),
        benefit({ benefitId: "b3", kind: "va", name: "VA antigo", archived: true }),
      ],
    });
    render(await BenefitsBlock({ session, options }));
    expect(screen.getByRole("heading", { name: "VR/VA" })).toBeInTheDocument();
    expect(screen.getByTestId("panel-benefit-vr")).toHaveTextContent("VR");
    expect(screen.getByTestId("panel-benefit-balance-vr")).toHaveTextContent("R$ 320,00");
    // BR1.4: the negative balance in text, with its sign, and highlighted.
    const negative = screen.getByTestId("panel-benefit-balance-va");
    expect(negative).toHaveTextContent("−R$ 50,00 (negativo)");
    expect(negative).toHaveClass("text-destructive");
    expect(screen.getByTestId("panel-benefit-balance-vr")).not.toHaveClass("text-destructive");
    expect(screen.queryByText("VA antigo")).not.toBeInTheDocument();
    expect(screen.getByTestId("panel-benefits-open")).toHaveAttribute("href", "/vr-va");
  });

  it("with only archived benefits, invites to register one (BR1.8)", async () => {
    vi.mocked(loadBenefitsFor).mockResolvedValue({
      ok: true,
      value: [benefit({ archived: true })],
    });
    render(await BenefitsBlock({ session, options }));
    expect(screen.getByTestId("panel-benefits-empty")).toHaveTextContent(
      "Cadastre seu VR ou VA para acompanhar o saldo.",
    );
    expect(screen.getByTestId("panel-benefits-open")).toHaveTextContent("Cadastrar benefício");
  });

  it("shows its own notice with [Tentar de novo] when the read answers a failure", async () => {
    vi.mocked(loadBenefitsFor).mockResolvedValue({
      ok: false,
      error: { code: "UNEXPECTED", message: "x" },
    } as never);
    render(await BenefitsBlock({ session, options }));
    expect(screen.getByTestId("block-error-benefits")).toHaveTextContent(
      "Não foi possível carregar os benefícios.",
    );
    expect(screen.getByTestId("block-error-benefits-retry")).toHaveTextContent("Tentar de novo");
  });

  it("a block that throws stays inside its boundary; the sibling block still shows", () => {
    function Throwing(): never {
      throw new Error("benefits read");
    }
    render(
      <>
        <BlockErrorBoundary message={BLOCK_MESSAGES.benefits} block="benefits">
          <Throwing />
        </BlockErrorBoundary>
        <BlockErrorBoundary message={BLOCK_MESSAGES.balance} block="balance">
          <p data-testid="balance-ok">Saldo do mês</p>
        </BlockErrorBoundary>
      </>,
    );
    expect(screen.getByTestId("block-error-benefits")).toHaveTextContent(BLOCK_MESSAGES.benefits);
    expect(screen.getByTestId("balance-ok")).toBeInTheDocument();
  });

  it("is in its own Suspense and boundary on the panel page", () => {
    const page = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "painel", "page.tsx"),
      "utf8",
    );
    const boundary = page.indexOf('block="benefits"');
    expect(boundary).toBeGreaterThan(-1);
    const after = page.slice(boundary);
    expect(after.indexOf("<Suspense")).toBeLessThan(after.indexOf("<BenefitsBlock"));
  });
});
