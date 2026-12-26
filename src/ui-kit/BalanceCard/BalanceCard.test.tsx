// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { balanceReading, formatBalance } from "./balance-text";
import { BalanceCard, monthName, outsideText } from "./BalanceCard";

// Intent 261206, U4 (R8, F9, BR7.1 to BR7.4): the top of an organizer shows "Saídas do mês" and,
// in a shared organizer, "Minha parte"; never "entradas menos gastos". Every value is text.
describe("BalanceCard", () => {
  it("shows only Saídas do mês in a region named after the month (BR7.2, BR7.3)", () => {
    render(<BalanceCard month="2026-11" expenseCents={376_544} />);
    expect(screen.getByRole("region", { name: "Resumo de novembro" })).toBeInTheDocument();
    expect(screen.getByText("Saídas do mês")).toBeInTheDocument();
    expect(screen.getByTestId("balance-expense")).toHaveTextContent("R$ 3.765,44");
    expect(screen.queryByTestId("balance-amount")).not.toBeInTheDocument();
    expect(screen.queryByTestId("balance-my-share")).not.toBeInTheDocument();
    expect(screen.queryByText(/Entradas/)).not.toBeInTheDocument();
    expect(screen.queryByTestId("balance-outside")).not.toBeInTheDocument();
    expect(screen.queryByTestId("balance-empty")).not.toBeInTheDocument();
  });

  it("adds Minha parte in a shared organizer (BR7.1)", () => {
    render(
      <BalanceCard
        month="2026-12"
        expenseCents={344_000}
        myShare={{ myShareCents: 172_000, partial: false }}
      />,
    );
    expect(screen.getByTestId("balance-my-share-label")).toHaveTextContent(/^Minha parte$/);
    expect(screen.getByTestId("balance-my-share")).toHaveTextContent("R$ 1.720,00");
    expect(screen.queryByTestId("balance-my-share-partial")).not.toBeInTheDocument();
  });

  it("says when Minha parte is partial because the Divisão waits (BR7.1)", () => {
    render(
      <BalanceCard
        month="2026-12"
        expenseCents={10_000}
        myShare={{ myShareCents: 4_000, partial: true }}
      />,
    );
    expect(screen.getByTestId("balance-my-share-label")).toHaveTextContent("Minha parte (parcial)");
    expect(screen.getByTestId("balance-my-share-partial")).toHaveTextContent(
      "Sua cota nos gastos divididos ainda não entrou.",
    );
  });

  it("says how much stayed out of the total (BR7.4)", () => {
    render(<BalanceCard month="2026-12" expenseCents={0} outsideTotalCents={30_000} />);
    expect(screen.getByTestId("balance-outside")).toHaveTextContent(
      "R$ 300,00 aguardando confirmação ou recusados, fora do total",
    );
    // Something is out of the total: the month is not empty.
    expect(screen.queryByTestId("balance-empty")).not.toBeInTheDocument();
  });

  it("shows R$ 0,00 and Nenhum gasto neste mês for an empty month", () => {
    render(<BalanceCard month="2026-01" expenseCents={0} />);
    expect(screen.getByTestId("balance-expense")).toHaveTextContent("R$ 0,00");
    expect(screen.getByTestId("balance-empty")).toHaveTextContent("Nenhum gasto neste mês");
    // Intent 261214 (FR3.3): a card with amounts never brings the kitten.
    expect(screen.queryByTestId("brand-mascot")).not.toBeInTheDocument();
  });

  it("is the highlight card, the amount large and in the colour of the text (intent 261214, FR6.1, FR6.2)", () => {
    render(<BalanceCard month="2026-12" expenseCents={344_000} />);
    expect(screen.getByRole("region")).toHaveClass("bg-card-hero", "rounded-card");
    const amount = screen.getByTestId("balance-expense");
    expect(amount).toHaveClass("type-amount-hero");
    expect(amount.className).not.toMatch(/text-(accent|income|expense|destructive)/);
    expect(document.querySelectorAll(".bg-accent")).toHaveLength(0);
  });
});

describe("balance texts", () => {
  it("formats from integer cents with U+2212 for negatives and names the month", () => {
    expect(formatBalance(-1)).toMatch(/^− R\$\s0,01$/);
    expect(formatBalance(0)).toMatch(/^R\$\s0,00$/);
    expect(balanceReading(123_456)).toMatch(/^saldo de R\$\s1\.234,56$/);
    expect(monthName("2026-12")).toBe("dezembro");
    expect(outsideText(5)).toMatch(/^R\$\s0,05 aguardando confirmação ou recusados/);
    expect(() => formatBalance(1.5)).toThrow(RangeError);
  });
});
