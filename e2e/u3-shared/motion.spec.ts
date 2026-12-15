import { expect, type Page, test } from "@playwright/test";
import { currentMonth } from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261214, U3 (FR9.1, FR9.2, NFR4; interaction-spec.md "Regras de movimento"): with the
// normal motion a dialog rises, the cards of the Painel settle, the buttons shrink when pressed and
// the theme changes with a short transition; with "reduzir movimento" none of them runs.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

const styleOf = (page: Page, testId: string, property: "animationName" | "transitionProperty") =>
  page.getByTestId(testId).evaluate((element, name) => getComputedStyle(element)[name], property);

/** What moves on the screens of a signed-in person. */
async function motionOf(page: Page) {
  await page.goto(`/painel?mes=${currentMonth()}`);
  await expect(page.getByTestId("person-balance")).toBeVisible();
  const cards = await page
    .locator("main.motion-settle")
    .evaluate((main) =>
      [...main.children].slice(0, 2).map((card) => getComputedStyle(card).animationName),
    );
  const theme = await page
    .locator("body")
    .evaluate((body) => [
      getComputedStyle(body).transitionProperty,
      getComputedStyle(body).transitionDuration,
    ]);

  await page.goto("/perfil");
  const button = await styleOf(page, "delete-account-open", "transitionProperty");
  await page.getByTestId("delete-account-open").click();
  await expect(page.getByTestId("delete-account-dialog")).toBeVisible();
  const dialog = await styleOf(page, "delete-account-dialog", "animationName");
  const overlay = await styleOf(page, "delete-account-dialog-overlay", "animationName");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("delete-account-dialog")).toHaveCount(0);
  return { cards, theme, button, dialog, overlay };
}

test("com o movimento normal, a confirmação sobe, os cards assentam e a troca de tema tem transição (FR9.1)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await signIn(page, await confirmedAccount("Nina"));
  const motion = await motionOf(page);
  expect(motion.dialog).toBe("motion-rise-in");
  expect(motion.overlay).toBe("motion-fade-in");
  // The balance card, the LCP element, only rises; the next card also fades in.
  expect(motion.cards[0]).toBe("motion-settle-in-solid");
  expect(motion.cards[1]).toBe("motion-settle-in");
  expect(motion.theme).toEqual(["background-color, color", "0.2s, 0.2s"]);
  expect(motion.button).toBe("transform");
});

test("com 'reduzir movimento', nada anima e a troca de tema é instantânea (FR9.2, NFR4)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page, await confirmedAccount("Olga"));
  const motion = await motionOf(page);
  expect(motion.dialog).toBe("none");
  expect(motion.overlay).toBe("none");
  expect(motion.cards).toEqual(["none", "none"]);
  expect(motion.theme[0]).toBe("none");
  expect(motion.button).toBe("none");
  // The dialog still closes at once, with nothing left on the screen (checked in motionOf).
});
