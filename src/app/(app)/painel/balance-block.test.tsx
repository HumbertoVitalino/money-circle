// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { redirect } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadBalanceBlock } from "@/app/_server/personal-balance-use-cases";
import { loadMonthEntries } from "@/app/_server/personal-income-use-cases";
import { BALANCE_LOAD_FAILED } from "@/ui-kit/PersonBalanceCard/PersonBalanceCard";
import { BalanceBlock } from "./blocks";

// Intent 261214 (FR6.1, NFR1.40): the "Saldo final" of the highlight card is the LCP element of
// the panel, so the page renders the balance block outside a Suspense, in the first part of the
// response. Streamed after the header, it was painted after the page's scripts had run and the
// simulated LCP of Lighthouse went from about 0.9 s to above 3 s (verify on PR #19). Without the
// Suspense, a defect of the read must not throw out of the block (it would take the whole panel to
// error.tsx): the block shows its own notice, as the others do through their boundary (F4.2).
vi.mock("@/app/_server/personal-balance-use-cases", () => ({ loadBalanceBlock: vi.fn() }));
vi.mock("@/app/_server/personal-income-use-cases", () => ({ loadMonthEntries: vi.fn() }));
vi.mock("@/app/_server/card-use-cases", () => ({}));
vi.mock("@/app/_server/benefits-use-cases", () => ({}));
vi.mock("@/app/_server/savings-use-cases", () => ({}));
vi.mock("../perfil/rendimentos/actions", () => ({}));
vi.mock("../organizer-actions", () => ({}));
vi.mock("./PanelClient", () => ({ PanelCategories: () => null, PanelOrganizers: () => null }));
vi.mock("./PanelIncomeEntries", () => ({ PanelIncomeEntries: () => null }));
vi.mock("next/navigation", async (actual) => ({
  ...(await actual<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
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

const props = {
  session,
  month: "2026-12",
  currentMonth: "2026-12",
  options: { correlationId: "0c8f3d7e-2a41-4b5c-9d6e-7f8a9b0c1d2e" },
};

const balance = {
  openingCents: 1_000_000,
  incomeCents: 500_000,
  myExpensesCents: 232_000,
  investedCents: 0,
  redeemedCents: 0,
  closingCents: 1_268_000,
  partial: [],
};

beforeEach(() => {
  vi.mocked(loadMonthEntries).mockRejectedValue(new Error("entries"));
});
afterEach(() => {
  vi.mocked(loadBalanceBlock).mockReset();
  vi.mocked(loadMonthEntries).mockReset();
});

describe("BalanceBlock (F4.3; intent 261214, FR6.1, NFR1.40)", () => {
  it("shows the Saldo final in the highlight card", async () => {
    vi.mocked(loadBalanceBlock).mockResolvedValue({
      ok: true,
      value: { state: "balance", balance, startMonth: "2026-01", organizerNames: {} },
    } as never);
    render(await BalanceBlock(props));
    expect(screen.getByTestId("person-balance")).toHaveAttribute("data-state", "balance");
    expect(screen.getByTestId("balance-closing")).toHaveTextContent("R$ 12.680,00");
    // Without the month's entries, [Entradas do mês] goes to Perfil > Rendimentos.
    expect(screen.getByTestId("balance-income-open")).toHaveAttribute(
      "href",
      "/perfil/rendimentos?mes=2026-12",
    );
  });

  it("shows its own notice with the request's code when the read answers a failure", async () => {
    vi.mocked(loadBalanceBlock).mockResolvedValue({
      ok: false,
      error: { code: "NOT_FOUND", reason: "balance.not_found" },
    } as never);
    render(await BalanceBlock(props));
    const notice = screen.getByTestId("block-error-balance");
    expect(notice).toHaveTextContent(BALANCE_LOAD_FAILED);
    expect(notice).toHaveTextContent(`Código: ${props.options.correlationId}`);
  });

  it("turns a defect of the read into its notice instead of throwing out of the panel", async () => {
    vi.mocked(loadBalanceBlock).mockRejectedValue(new Error("balance.sum_mismatch"));
    render(await BalanceBlock(props));
    expect(screen.getByTestId("block-error-balance")).toHaveTextContent(BALANCE_LOAD_FAILED);
    expect(screen.queryByTestId("person-balance")).not.toBeInTheDocument();
  });

  it("lets Next's own signals through (a redirect is never shown as a failure)", async () => {
    let signal: unknown;
    try {
      redirect("/entrar");
    } catch (error) {
      signal = error;
    }
    expect(signal).toBeDefined();
    vi.mocked(loadBalanceBlock).mockRejectedValue(signal);
    await expect(BalanceBlock(props)).rejects.toBe(signal);
  });

  it("is rendered outside every Suspense on the panel page, in the first part", () => {
    const page = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "painel", "page.tsx"),
      "utf8",
    );
    const block = page.indexOf("<BalanceBlock");
    expect(block).toBeGreaterThan(-1);
    expect(page.indexOf('block="balance"')).toBeLessThan(block);
    expect(page.indexOf("<Suspense")).toBeGreaterThan(block);
  });
});
