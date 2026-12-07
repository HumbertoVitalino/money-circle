// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { balanceReading, formatBalance } from "./balance-text";
import { BalanceCard, monthName } from "./BalanceCard";

// BR19.1, AC3.1.1, interaction-spec "BalanceCard": signs written, never only a color. Since
// intent 261206 (U1: BR4.1) an organizer holds only expenses: no "Entradas" line.
describe("BalanceCard", () => {
  it("shows the balance and − saídas in a region named after the month, with no entradas", () => {
    render(<BalanceCard month="2026-11" expenseCents={376_544} balanceCents={-376_544} />);
    expect(screen.getByRole("region", { name: "Resumo de novembro" })).toBeInTheDocument();
    expect(screen.getByTestId("balance-amount")).toHaveTextContent("− R$ 3.765,44");
    expect(screen.getByTestId("balance-expense")).toHaveTextContent("− R$ 3.765,44");
    expect(screen.queryByTestId("balance-income")).not.toBeInTheDocument();
    expect(screen.queryByText("Entradas")).not.toBeInTheDocument();
    expect(screen.queryByTestId("balance-empty")).not.toBeInTheDocument();
  });

  it("writes a negative balance with the minus sign and reads it as saldo negativo", () => {
    render(<BalanceCard month="2026-03" expenseCents={5_000} balanceCents={-5_000} />);
    const amount = screen.getByTestId("balance-amount");
    expect(amount).toHaveTextContent("− R$ 50,00");
    expect(amount).toHaveTextContent("saldo negativo de R$ 50,00");
    expect(screen.getByRole("region", { name: "Resumo de março" })).toBeInTheDocument();
  });

  it("shows R$ 0,00 and Nenhum gasto neste mês for an empty month", () => {
    render(<BalanceCard month="2026-01" expenseCents={0} balanceCents={0} />);
    expect(screen.getByTestId("balance-amount")).toHaveTextContent("R$ 0,00");
    expect(screen.getByTestId("balance-empty")).toHaveTextContent("Nenhum gasto neste mês");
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
