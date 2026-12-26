// Intent 261214, U4 (FR6.5): what every sheet with fields keeps once it moved to the common Sheet,
// for the component tests of the 13 sheets: the title is still the name of the dialog (in the
// hand-lettered sheet title), the old data-testid is on the dialog, the layer is the one it had
// before (`stackLevel`), it rises and goes down (`motion-sheet`), and the main action sits at its
// foot, in apricot when it is the action of the sheet. The screens of the unit share
// `expectOnlyAccent`, one apricot action per screen.
import { screen } from "@testing-library/react";
import { expect } from "vitest";

export interface SheetExpectation {
  /** The title of the sheet, its accessible name. */
  name: string | RegExp;
  /** The data-testid the dialog had before, kept on it. */
  testId: string;
  /** 0, 1 or 2. */
  level: 0 | 1 | 2;
  /** The data-testid of the main action, expected in the foot. */
  action: string;
  /** False when the action at the foot is not the apricot one (a "Fechar", for example). */
  accent?: boolean;
}

export function expectOnSheet({
  name,
  testId,
  level,
  action,
  accent = true,
}: SheetExpectation): HTMLElement {
  const dialog = screen.getByRole("dialog", { name });
  expect(dialog).toHaveAttribute("data-testid", testId);
  expect(dialog).toHaveAttribute("data-stack-level", String(level));
  expect(dialog).toHaveClass("motion-sheet", "sheet-fit", "rounded-t-sheet");
  expect(screen.getByRole("heading", { name })).toHaveClass("type-sheet");
  expect(screen.getByTestId(`${testId}-close`)).toHaveAccessibleName("Fechar");
  const button = screen.getByTestId(action);
  expect(screen.getByTestId(`${testId}-footer`)).toContainElement(button);
  if (accent) expect(button).toHaveClass("bg-accent");
  return dialog;
}

/** FR6.2 (decision 5): the main action of a screen is the only thing in apricot on it. */
export function expectOnlyAccent(testId: string): void {
  expect([...document.querySelectorAll(".bg-accent")]).toEqual([screen.getByTestId(testId)]);
}

/** True when `first` comes before `second` in the document. */
export function comesBefore(first: Element, second: Element): boolean {
  return (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}
