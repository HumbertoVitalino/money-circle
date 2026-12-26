// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { splitExample } from "./split-example";
import { SplitExplanation } from "./SplitExplanation";

// Intent 261220 (FR1.4, FR6.3): the same sentence and example everywhere.
describe("SplitExplanation", () => {
  it("divides the example by the rule of the Divisão, to the cent", () => {
    const example = splitExample();
    expect(example.people.map((p) => p.shareCents)).toEqual([60_000, 40_000]);
    expect(example.people.reduce((sum, p) => sum + p.shareCents, 0)).toBe(example.totalCents);
  });

  it("says the rule in one sentence and shows the example in numbers", () => {
    render(<SplitExplanation />);
    const block = screen.getByTestId("split-explanation");
    expect(block).toHaveTextContent("A conta é dividida na proporção do que cada um recebe.");
    const people = screen
      .getAllByTestId("split-example-person")
      .map((p) => p.textContent?.replaceAll("\u00a0", " "));
    expect(people).toEqual([
      "quem recebe R$ 3.000,00 paga R$ 600,00",
      "quem recebe R$ 2.000,00 paga R$ 400,00",
    ]);
  });
});
