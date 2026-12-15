import type { Page } from "@playwright/test";

// Intent 261214, U3 (FR9.1): the cards of the Painel settle in, sheets slide up and notices fade
// in. axe reads the colours as painted at that moment, so a text halfway through its fade-in is
// measured against a blended background and fails the contrast check. Before an axe run, wait for
// the animations that end; endless ones (the skeleton's pulse, the kitten's tail) are skipped.
export async function waitForAnimations(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const finite = document
      .getAnimations()
      .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity);
    await Promise.all(finite.map((animation) => animation.finished.catch(() => undefined)));
  });
}
