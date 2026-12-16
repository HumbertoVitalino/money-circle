import { expect, test } from "@playwright/test";
import { expectAboveKeyboard, expectAtFoot, fakeIphoneKeyboard } from "../support/ios-keyboard";
import { openMoreOptions, openQuickAdd } from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261215 (FR1.1 to FR1.5, NFR3): with the iPhone's keyboard, which covers the foot of the
// page without shrinking it, the foot of each sheet sits right above the keyboard, the focused
// field stays whole between the top of the sheet and the keyboard (the body of the sheet scrolls,
// the page never does), and the sheet goes back to the foot of the screen when it closes. Two
// sheets of the common Sheet: "Novo gasto" and "Nova caixinha".
test.beforeEach(async ({ page }) => {
  await resetAuthAttempts();
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("Novo gasto fica acima do teclado do iPhone e volta à base quando ele fecha (FR1.1 a FR1.3)", async ({
  page,
}) => {
  await fakeIphoneKeyboard(page);
  const account = await confirmedAccount("Ana");
  await signIn(page, account);
  const sheet = page.getByTestId("quick-add");

  // A tap on the amount opens the keyboard.
  await openQuickAdd(page);
  await expectAboveKeyboard(page, sheet, page.getByTestId("amount-input"));
  await page.keyboard.type("1250");
  await expect(page.getByTestId("amount-input")).toHaveValue("12,50");
  await expectNoViolations(page, "Novo gasto com o teclado do iPhone");

  // The keyboard closes: the sheet goes back to the foot of the screen.
  await expectAtFoot(page, sheet);

  // A field further down: the body of the sheet scrolls by itself, the header stays.
  await openMoreOptions(page);
  await page.getByTestId("record-description").click();
  await expectAboveKeyboard(page, sheet, page.getByTestId("record-description"));
  await expect(page.getByRole("heading", { name: "Novo gasto" })).toBeInViewport();

  await expectAtFoot(page, sheet);
});

test("Nova caixinha fica acima do teclado do iPhone, mesmo com a área visível deslocada (FR1.1, FR1.5)", async ({
  page,
}) => {
  // Safari also moves the visible area down the page while the keyboard is open.
  await fakeIphoneKeyboard(page, { shift: 40 });
  const account = await confirmedAccount("Beto");
  await signIn(page, account);
  await page.goto("/investimentos");
  await page.getByTestId("savings-new").click();
  const sheet = page.getByTestId("savings-box-dialog");

  // The other sheets keep the focus on their first field (FR2 is only for Novo gasto).
  await expectAboveKeyboard(page, sheet, page.getByTestId("savings-box-name"));
  await page.getByTestId("amount-input").click();
  await expectAboveKeyboard(page, sheet, page.getByTestId("amount-input"));
  await expectNoViolations(page, "Nova caixinha com o teclado do iPhone");

  await expectAtFoot(page, sheet);
});
