import type { Page } from "@playwright/test";

// Intent 261214, U3 (FR9.1): the cards of the Painel settle in, sheets slide up and notices fade
// in. axe reads the colours as painted at that moment, so a text halfway through its fade-in is
// measured against a blended background and fails the contrast check. Before an axe run, wait for
// the animations that end; endless ones (the skeleton's pulse, the kitten's tail) are skipped.
// The wait looks again after each round: the blocks of the Painel stream in, so cards that arrive
// while the first ones settle start an animation of their own (U4).
export async function waitForAnimations(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const running = () =>
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.playState !== "finished" &&
            animation.effect?.getComputedTiming().endTime !== Infinity,
        );
    for (let round = running(); round.length > 0; round = running()) {
      await Promise.all(round.map((animation) => animation.finished.catch(() => undefined)));
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  });
}
