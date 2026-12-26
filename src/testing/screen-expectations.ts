// Intent 261214, U4 (FR6.1, FR7.1): what every redesigned screen keeps, for the component tests of
// the groups: exactly one visible h1 with the title of the screen, and empty lists with the kitten
// asleep, "Nada por aqui ainda." and a sentence. One apricot action per screen is
// `expectOnlyAccent`, in sheet-expectations.
import { screen, within } from "@testing-library/react";
import { expect } from "vitest";

/** The one h1 of the screen, in `type-title`, with exactly this text. */
export function expectScreenTitle(title: string): void {
  const headings = screen.getAllByRole("heading", { level: 1 });
  expect(headings.map((heading) => heading.textContent)).toEqual([title]);
  expect(headings[0]).toHaveClass("type-title");
  expect(headings[0]).toBeVisible();
}

/** The empty state of the screen, returned so the test can look for its action. */
export function expectEmptyList(sentence: string): HTMLElement {
  const empty = screen.getByTestId("empty-state");
  expect(within(empty).getByRole("heading", { name: "Nada por aqui ainda." })).toBeVisible();
  expect(empty).toHaveTextContent(sentence);
  expect(within(empty).getByTestId("brand-mascot")).toHaveAttribute("data-pose", "sleeping");
  return empty;
}
