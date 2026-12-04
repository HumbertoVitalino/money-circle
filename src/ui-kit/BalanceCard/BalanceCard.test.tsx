// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { balanceReading, formatBalance } from "./balance-text";
import { BalanceCard, monthName } from "./BalanceCard";

// BR19.1, AC3.1.1, interaction-spec "BalanceCard": signs written, never only a color.
describe("BalanceCard", () => {
  it("shows the balance, + entradas and − saídas of AC3.1.1 in a region named after the month", () => {
    render(
      <BalanceCard
        month="2026-11"
        incomeCents={500_000}
        expenseCents={376_544}
        balanceCents={123_456}
      />,
    );
    expect(screen.getByRole("region", { name: "Resumo de novembro" })).toBeInTheDocument();
    expect(screen.getByTestId("balance-amount")).toHaveTextContent("R$ 1.234,56");
    expect(screen.getByTestId("balance-income")).toHaveTextContent("+ R$ 5.000,00");
    expect(screen.getByTestId("balance-expense")).toHaveTextContent("− R$ 3.765,44");
    expect(screen.queryByTestId("balance-empty")).not.toBeInTheDocument();
  });

  it("writes a negative balance with the minus sign and reads it as saldo negativo", () => {
    render(
      <BalanceCard month="2026-03" incomeCents={0} expenseCents={5_000} balanceCents={-5_000} />,
    );
    const amount = screen.getByTestId("balance-amount");
    expect(amount).toHaveTextContent("− R$ 50,00");
    expect(amount).toHaveTextContent("saldo negativo de R$ 50,00");
    expect(screen.getByRole("region", { name: "Resumo de março" })).toBeInTheDocument();
  });

  it("shows R$ 0,00 and Nenhum lançamento neste mês for an empty month", () => {
    render(<BalanceCard month="2026-01" incomeCents={0} expenseCents={0} balanceCents={0} />);
    expect(screen.getByTestId("balance-amount")).toHaveTextContent("R$ 0,00");
    expect(screen.getByTestId("balance-empty")).toHaveTextContent("Nenhum lançamento neste mês");
  });
});

describe("balance texts", () => {
  it("formats from integer cents with U+2212 for negatives and names the month", () => {
    expect(formatBalance(-1)).toMatch(/^− R\$\s0,01$/);
    expect(formatBalance(0)).toMatch(/^R\$\s0,00$/);
    expect(balanceReading(123_456)).toMatch(/^saldo de R\$\s1\.234,56$/);
    expect(monthName("2026-12")).toBe("dezembro");
    expect(() => formatBalance(1.5)).toThrow(RangeError);
  });
});
