// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { splitProportionally } from "@/shared-kernel/money";
import { basisPointsWidth, simulateSplit } from "./split-simulation";
import { SplitSimulator } from "./SplitSimulator";

// Intl puts a no-break space after "R$"; toHaveTextContent folds it into a plain space, so the
// expected texts below are written with plain spaces.

async function type(testId: string, text: string) {
  const input = screen.getByTestId(testId);
  await userEvent.clear(input);
  if (text) await userEvent.type(input, text);
}

describe("simulateSplit (intent 261211, Step 18)", () => {
  it("splits R$ 2.000,00 by R$ 6.500,00 and R$ 4.500,00 like the app's Divisão", () => {
    const result = simulateSplit({ higherCents: 650_000, lowerCents: 450_000, billCents: 200_000 });
    expect(result).toEqual({
      kind: "ok",
      higher: { shareCents: 118_182, proportionBasisPoints: 5_910, halfCents: 100_000 },
      lower: { shareCents: 81_818, proportionBasisPoints: 4_090, halfCents: 100_000 },
    });
    // The same rule as the app: splitProportionally gives the very same parts.
    const app = splitProportionally(200_000, [
      { id: "a", incomeCents: 650_000, consentAcceptedAt: "" },
      { id: "b", incomeCents: 450_000, consentAcceptedAt: "" },
    ]);
    expect(app.map((share) => share.shareCents)).toEqual([118_182, 81_818]);
  });

  it("gives 50/50 for equal incomes, the leftover cent of an odd bill to the first field", () => {
    const result = simulateSplit({ higherCents: 500_000, lowerCents: 500_000, billCents: 100_001 });
    expect(result).toMatchObject({
      kind: "ok",
      higher: { shareCents: 50_001, proportionBasisPoints: 5_000, halfCents: 50_001 },
      lower: { shareCents: 50_000, proportionBasisPoints: 5_000, halfCents: 50_000 },
    });
  });

  it("puts the whole bill on the only income when the other is zero", () => {
    const result = simulateSplit({ higherCents: 300_000, lowerCents: 0, billCents: 150_000 });
    expect(result).toMatchObject({
      kind: "ok",
      higher: { shareCents: 150_000, proportionBasisPoints: 10_000 },
      lower: { shareCents: 0, proportionBasisPoints: 0 },
    });
  });

  it("asks for the missing amounts instead of dividing by zero, and refuses amounts too large", () => {
    expect(simulateSplit({ higherCents: 1, lowerCents: 1, billCents: 0 })).toEqual({
      kind: "missing-bill",
    });
    expect(simulateSplit({ higherCents: 0, lowerCents: 0, billCents: 10_000 })).toEqual({
      kind: "missing-income",
    });
    expect(simulateSplit({ higherCents: 1_000_000_000, lowerCents: 1, billCents: 1 })).toEqual({
      kind: "too-large",
    });
    expect(simulateSplit({ higherCents: 1.5, lowerCents: 1, billCents: 1 })).toEqual({
      kind: "too-large",
    });
  });

  it("always adds the parts up to the bill, to the cent, and the proportions to 100%", () => {
    const cases: [number, number, number][] = [
      [650_000, 450_000, 200_000],
      [333_333, 1, 99_999],
      [123_457, 98_765, 1],
      [700_001, 299_999, 777_777],
      [1, 2, 3],
      [999_999_999, 999_999_999, 999_999_999],
    ];
    for (const [higherCents, lowerCents, billCents] of cases) {
      const result = simulateSplit({ higherCents, lowerCents, billCents });
      if (result.kind !== "ok") throw new Error(`expected a split for ${billCents}`);
      expect(result.higher.shareCents + result.lower.shareCents).toBe(billCents);
      expect(result.higher.halfCents + result.lower.halfCents).toBe(billCents);
      expect(result.higher.proportionBasisPoints + result.lower.proportionBasisPoints).toBe(10_000);
      for (const cents of [result.higher.shareCents, result.lower.shareCents]) {
        expect(Number.isSafeInteger(cents)).toBe(true);
      }
    }
  });

  it("turns basis points into a CSS width with no floating point", () => {
    expect(basisPointsWidth(5_910)).toBe("59.10%");
    expect(basisPointsWidth(5)).toBe("0.05%");
    expect(basisPointsWidth(10_000)).toBe("100.00%");
    expect(basisPointsWidth(-3)).toBe("0.00%");
  });
});

describe("SplitSimulator (intent 261211, Step 18)", () => {
  it("opens with the fictitious example and shows each part next to the struck half (FR2.1)", () => {
    render(<SplitSimulator />);
    expect(screen.getByLabelText("Renda de quem ganha mais")).toHaveValue("6.500,00");
    expect(screen.getByLabelText("Renda de quem ganha menos")).toHaveValue("4.500,00");
    expect(screen.getByLabelText("Conta do mês")).toHaveValue("2.000,00");
    expect(screen.getByTestId("simulator-share-higher")).toHaveTextContent("R$ 1.181,82");
    expect(screen.getByTestId("simulator-share-lower")).toHaveTextContent("R$ 818,18");
    expect(screen.getByTestId("simulator-proportion-higher")).toHaveTextContent("59,1% da conta");
    expect(screen.getByTestId("simulator-proportion-lower")).toHaveTextContent("40,9% da conta");
    expect(screen.getByTestId("simulator-half-higher").tagName).toBe("S");
    expect(screen.getByTestId("simulator-half-lower")).toHaveTextContent("R$ 1.000,00");
    expect(screen.getByTestId("simulator-comparison")).toHaveTextContent(
      "Quem ganha menos paga R$ 181,82 a menos por mês do que no metade-metade.",
    );
    expect(screen.getByTestId("simulator-notice")).toHaveTextContent(
      "Simulação. Nada do que você digita é guardado.",
    );
  });

  it("announces the result politely and names the section (NFR2)", () => {
    render(<SplitSimulator />);
    expect(screen.getByTestId("simulator-result")).toHaveAttribute("aria-live", "polite");
    expect(screen.getByRole("region", { name: "Façam a conta" })).toBe(
      screen.getByTestId("landing-simulator"),
    );
  });

  it("says the amounts are an example, on a card under the band's title (intent 261214, FR5.2)", () => {
    render(<SplitSimulator />);
    const simulator = screen.getByTestId("landing-simulator");
    expect(screen.getByTestId("simulator-example-label")).toHaveTextContent(/^Exemplo$/);
    expect(simulator).toContainElement(screen.getByTestId("simulator-example-label"));
    // The band of the fair split has the h2; the simulator's title comes under it.
    expect(screen.getByRole("heading", { level: 3, name: "Façam a conta" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument();
    expect(simulator).toHaveClass("bg-card", "rounded-card");
  });

  it("recalculates as the person types: equal incomes give 50/50", async () => {
    render(<SplitSimulator />);
    await type("simulator-input-lower", "6500");
    expect(screen.getByTestId("simulator-input-lower")).toHaveValue("6.500");
    expect(screen.getByTestId("simulator-share-higher")).toHaveTextContent("R$ 1.000,00");
    expect(screen.getByTestId("simulator-share-lower")).toHaveTextContent("R$ 1.000,00");
    expect(screen.getByTestId("simulator-proportion-lower")).toHaveTextContent("50,0% da conta");
    expect(screen.getByTestId("simulator-comparison")).toHaveTextContent(
      "Com rendas iguais, a divisão pela renda dá o próprio metade-metade.",
    );
  });

  it("puts the whole bill on one person when the other income is zero", async () => {
    render(<SplitSimulator />);
    await type("simulator-input-lower", "0");
    expect(screen.getByTestId("simulator-share-higher")).toHaveTextContent("R$ 2.000,00");
    expect(screen.getByTestId("simulator-share-lower")).toHaveTextContent("R$ 0,00");
    expect(screen.getByTestId("simulator-proportion-lower")).toHaveTextContent("0,0% da conta");
  });

  it("asks for what is missing when a field is empty or has no digits", async () => {
    render(<SplitSimulator />);
    await type("simulator-input-bill", "");
    expect(screen.getByTestId("simulator-message")).toHaveTextContent("Falta a conta do mês.");
    expect(screen.queryByTestId("simulator-share-higher")).not.toBeInTheDocument();

    await type("simulator-input-bill", "350,5");
    await type("simulator-input-higher", "abc");
    expect(screen.getByTestId("simulator-input-higher")).toHaveValue("");
    await type("simulator-input-lower", "");
    expect(screen.getByTestId("simulator-message")).toHaveTextContent(
      "Falta pelo menos uma renda.",
    );

    await type("simulator-input-lower", "99999999");
    expect(screen.getByTestId("simulator-message")).toHaveTextContent(
      "Use valores de até R$ 9.999.999,99.",
    );
  });

  it("keeps the two parts adding up to the bill, to the cent, for typed amounts", async () => {
    render(<SplitSimulator />);
    await type("simulator-input-higher", "3333,33");
    await type("simulator-input-lower", "1234,56");
    await type("simulator-input-bill", "1000,01");
    const cents = (testId: string) =>
      Number.parseInt(screen.getByTestId(testId).textContent!.replace(/\D/g, ""), 10);
    expect(cents("simulator-share-higher") + cents("simulator-share-lower")).toBe(100_001);
    expect(cents("simulator-half-higher") + cents("simulator-half-lower")).toBe(100_001);
  });
});
