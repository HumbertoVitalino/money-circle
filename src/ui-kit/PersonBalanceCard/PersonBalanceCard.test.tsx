// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  monthWithYear,
  partialLines,
  partialText,
  signedAmount,
  spokenSignedAmount,
  startsInText,
} from "./balance-lines";
import {
  BALANCE_LOAD_FAILED,
  EMPTY_TEXT,
  type PersonBalanceFigures,
  PersonBalanceCard,
  WEALTH_TEXT,
} from "./PersonBalanceCard";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));

// Intent 261206, U4 (interaction-spec "PersonBalanceCard", R1, F4.3): every state of the card.
const FIGURES: PersonBalanceFigures = {
  openingCents: 1_000_000,
  incomeCents: 600_000,
  myExpensesCents: 282_000,
  investedCents: 50_000,
  redeemedCents: 0,
  closingCents: 1_268_000,
  partial: [],
};

function balance(overrides: Partial<PersonBalanceFigures> = {}, names = {}) {
  return render(
    <PersonBalanceCard
      data={{ state: "balance", balance: { ...FIGURES, ...overrides }, organizerNames: names }}
      incomeAction={<button data-testid="balance-income-open">Entradas do mês</button>}
    />,
  );
}

describe("PersonBalanceCard", () => {
  it("default: the five lines of R1 with the signs in text, without Resgates (BR4.1)", () => {
    balance();
    const region = screen.getByRole("region", { name: "Saldo do mês" });
    expect(region).toHaveAttribute("data-state", "balance");
    expect(screen.getByTestId("balance-opening")).toHaveTextContent("Saldo anterior");
    expect(screen.getByTestId("balance-opening")).toHaveTextContent("R$ 10.000,00");
    expect(screen.getByTestId("balance-income")).toHaveTextContent("Entradas");
    expect(screen.getByTestId("balance-income")).toHaveTextContent("+ R$ 6.000,00");
    expect(screen.getByTestId("balance-income")).toHaveTextContent("mais R$ 6.000,00");
    expect(screen.getByTestId("balance-my-expenses")).toHaveTextContent("Minha parte nas saídas");
    expect(screen.getByTestId("balance-my-expenses")).toHaveTextContent("− R$ 2.820,00");
    expect(screen.getByTestId("balance-my-expenses")).toHaveTextContent("menos R$ 2.820,00");
    expect(screen.getByTestId("balance-invested")).toHaveTextContent("menos R$ 500,00");
    expect(screen.queryByTestId("balance-redeemed")).not.toBeInTheDocument();
    expect(screen.getByTestId("balance-closing")).toHaveTextContent("Saldo final");
    expect(screen.getByTestId("balance-closing")).toHaveTextContent("R$ 12.680,00");
    expect(screen.getByTestId("balance-income-open")).toBeInTheDocument();
    expect(screen.queryByTestId("balance-partial")).not.toBeInTheDocument();
  });

  it("shows Resgates only when there is one (BR4.1)", () => {
    balance({ redeemedCents: 10_000, closingCents: 1_278_000 });
    expect(screen.getByTestId("balance-redeemed")).toHaveTextContent("Resgates");
    expect(screen.getByTestId("balance-redeemed")).toHaveTextContent("+ R$ 100,00");
  });

  it("is the highlight card: Saldo final first and large, what comes in sage (intent 261214, FR6.1)", () => {
    balance();
    const region = screen.getByRole("region", { name: "Saldo do mês" });
    expect(region).toHaveClass("bg-card-hero", "rounded-card");
    expect(
      [...region.querySelectorAll("dl > div")].map((line) => line.getAttribute("data-testid")),
    ).toEqual([
      "balance-closing",
      "balance-opening",
      "balance-income",
      "balance-my-expenses",
      "balance-invested",
    ]);
    expect(within(screen.getByTestId("balance-closing")).getByRole("definition")).toHaveClass(
      "type-amount-hero",
    );
    expect(within(screen.getByTestId("balance-income")).getByRole("definition")).toHaveClass(
      "text-income",
    );
    expect(within(screen.getByTestId("balance-my-expenses")).getByRole("definition")).toHaveClass(
      "text-expense",
    );
  });

  it("writes every amount with digits of the same width, never hand-lettered (FR2.2)", () => {
    balance({ redeemedCents: 10_000 });
    const amounts = screen.getAllByRole("definition");
    expect(amounts).toHaveLength(6);
    for (const amount of amounts) {
      expect(amount.className).toMatch(/(^|\s)(tabular-nums|type-amount-hero)(\s|$)/);
      expect(amount.className).not.toMatch(/font-display|type-(title|section|display)/);
    }
  });

  it("shows the total wealth only when given, in the current month (intent 261206, U6; BR2.3, F8)", () => {
    const { unmount } = balance();
    expect(screen.queryByTestId("balance-total-wealth")).not.toBeInTheDocument();
    unmount();
    render(
      <PersonBalanceCard
        data={{
          state: "balance",
          balance: FIGURES,
          organizerNames: {},
          totalWealthCents: 2_068_000,
        }}
      />,
    );
    expect(screen.getByTestId("balance-total-wealth")).toHaveTextContent(
      "Patrimônio total (saldo + caixinhas)",
    );
    expect(screen.getByTestId("balance-total-wealth")).toHaveTextContent("R$ 20.680,00");
  });

  it("negative: the minus sign, the word negativo and the highlight token (BR4.4)", () => {
    balance({ closingCents: -35_000 });
    const closing = screen.getByTestId("balance-closing");
    expect(closing).toHaveTextContent("−R$ 350,00 (negativo)");
    expect(closing).toHaveTextContent("menos R$ 350,00, negativo");
    expect(within(closing).getByText("−R$ 350,00 (negativo)").parentElement).toHaveClass(
      "text-destructive",
    );
  });

  it("partial: the title says parcial and each reason is a line, up to three (BR4.3)", () => {
    const partial = [
      { organizerId: "o-casa", month: "2026-12", reason: "split-waiting" as const },
      { organizerId: "o-gone", month: "2026-11", reason: "left-unsettled" as const },
      { organizerId: "o-casa", month: "2026-10", reason: "earlier-month-partial" as const },
      { organizerId: "o-casa", month: "2026-09", reason: "earlier-month-partial" as const },
    ];
    balance({ partial }, { "o-casa": "Casa" });
    expect(screen.getByTestId("balance-title")).toHaveTextContent("Saldo do mês (parcial)");
    const lines = within(screen.getByTestId("balance-partial")).getAllByRole("listitem");
    expect(lines.map((l) => l.textContent)).toEqual([
      "A Divisão de Casa espera a renda ou o consentimento de um membro em dezembro. Sua cota nos gastos divididos ainda não entrou.",
      "A Divisão de um organizador que você deixou de novembro não fechou antes da sua saída. Sua cota nos gastos divididos desse mês não entrou.",
      "O saldo anterior ainda não conta a sua cota de outubro em Casa.",
      "e mais 1",
    ]);
  });

  it("empty: no source and no starting wealth offers [Começar] to the welcome (BR2.4)", () => {
    render(<PersonBalanceCard data={{ state: "start" }} />);
    expect(screen.getByTestId("balance-empty-text")).toHaveTextContent(EMPTY_TEXT);
    expect(screen.getByTestId("balance-start")).toHaveAttribute("href", "/boas-vindas");
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
  });

  it("without starting wealth: [Informar] goes to the Patrimônio section (BR2.4, BR4.6)", () => {
    render(<PersonBalanceCard data={{ state: "wealth" }} />);
    expect(screen.getByTestId("balance-empty-text")).toHaveTextContent(WEALTH_TEXT);
    expect(screen.getByTestId("balance-inform")).toHaveAttribute(
      "href",
      "/perfil/rendimentos#patrimonio",
    );
  });

  it("before-start: says when the balance starts, never R$ 0,00 (BR1.3)", () => {
    render(<PersonBalanceCard data={{ state: "before-start", startMonth: "2026-12" }} />);
    expect(screen.getByTestId("balance-before-start")).toHaveTextContent(
      "Seu saldo começa em dezembro de 2026.",
    );
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
  });

  it("loading: a busy region with the final height", () => {
    render(<PersonBalanceCard data={{ state: "loading" }} />);
    const card = screen.getByTestId("person-balance-loading");
    expect(card).toHaveAttribute("aria-busy", "true");
    expect(card).toHaveClass("min-h-[236px]");
    expect(screen.getByRole("status")).toHaveTextContent("Carregando…");
  });

  it("error: the block's notice with [Tentar de novo] and the code (NFR3.32)", () => {
    render(<PersonBalanceCard data={{ state: "error", detail: "Código: abc" }} />);
    const alert = screen.getByTestId("block-error-balance");
    expect(alert).toHaveTextContent(BALANCE_LOAD_FAILED);
    expect(alert).toHaveTextContent("Código: abc");
    screen.getByTestId("block-error-balance-retry").click();
    expect(refresh).toHaveBeenCalled();
  });
});

describe("balance texts", () => {
  it("formats signed amounts, months and the start from integer cents", () => {
    expect(signedAmount(-1)).toMatch(/^−R\$\s0,01 \(negativo\)$/);
    expect(signedAmount(0)).toMatch(/^R\$\s0,00$/);
    expect(spokenSignedAmount(-100)).toMatch(/^menos R\$\s1,00, negativo$/);
    expect(monthWithYear("2027-01")).toBe("janeiro de 2027");
    expect(startsInText("2026-03")).toBe("Seu saldo começa em março de 2026.");
  });

  it("never names an organizer she left and keeps at most three reasons", () => {
    const line = { organizerId: "x", month: "2026-05", reason: "earlier-month-partial" as const };
    expect(partialText(line, null)).toBe(
      "O saldo anterior ainda não conta a sua cota de maio em um organizador que você deixou.",
    );
    expect(partialLines([line, line], {})).toMatchObject({ more: 0 });
    expect(partialLines([], {})).toEqual({ shown: [], more: 0 });
  });
});
