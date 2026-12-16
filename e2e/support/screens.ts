import { expect, type Page } from "@playwright/test";
import { expectNoViolations } from "./month-income";

// Intent 261214, U4 (FR6.1, NFR1, NFR2, NFR7): what every redesigned screen is checked for.

/** The smallest phone of the design system (NFR7). */
export const SMALL_PHONE = { width: 360, height: 740 };

export async function expectNoSidewaysScroll(page: Page, name: string) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, name).toBeLessThanOrEqual(0);
}

/** One visible h1 with `title`, nothing wider than the phone and nothing found by axe. */
export async function expectScreen(page: Page, title: string, name = title) {
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading, name).toHaveCount(1);
  await expect(heading, name).toHaveText(title);
  await expect(heading, name).toBeVisible();
  await expectNoSidewaysScroll(page, name);
  await expectNoViolations(page, name);
}

/** The empty list of the screen: the kitten asleep, the title and the sentence (FR7.1). */
export async function expectEmptyList(page: Page, sentence: string) {
  const empty = page.getByTestId("empty-state");
  await expect(empty).toContainText("Nada por aqui ainda.");
  await expect(empty).toContainText(sentence);
  await expect(empty.getByTestId("brand-mascot")).toHaveAttribute("data-pose", "sleeping");
  return empty;
}
