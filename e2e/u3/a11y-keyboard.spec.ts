import AxeBuilder from "@axe-core/playwright";
import { waitForAnimations } from "../support/animations";
import { devices, expect, type Page, test } from "@playwright/test";
import { invitationLinkFor } from "../../tests/support/mail";
import {
  acceptInNewContext,
  confirmedAccount,
  createOrganizer,
  invite,
  openMembers,
  resetAuthAttempts,
  signIn,
} from "../support/organizers";

// NFR8.3: no WCAG 2.1 AA violation on the switcher, the Members tab, the confirmation dialog and
// the invitation banner; creating an organizer, inviting and leaving with the keyboard only.
// Keyboard use is checked on a desktop browser, as in U1 and U2.
test.use({ ...devices["Desktop Chrome"] });

test.beforeEach(async () => {
  await resetAuthAttempts();
});

async function expectNoViolations(page: Page, name: string) {
  // The page title is rewritten after a server action; wait for it, then axe checks the page.
  await expect(page, name).toHaveTitle(/\S/);
  await waitForAnimations(page);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = results.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
  );
  expect(summary, name).toEqual([]);
}

// The panel gained blocks in intent 261206 (balance, cards, savings, VR/VA), so from where the
// focus starts it can take more than 40 presses to cycle back to the header: 80, as in e2e/u3-ownership.
async function tabUntil(page: Page, testId: string, key: "Tab" | "Shift+Tab" = "Tab") {
  const target = page.getByTestId(testId);
  await expect(target).toBeVisible();
  for (
    let i = 0;
    i < 80 && !(await target.evaluate((el) => el === document.activeElement));
    i += 1
  ) {
    await page.keyboard.press(key);
  }
  await expect(target).toBeFocused();
}

for (const scheme of ["light", "dark"] as const) {
  test(`organizadores sem violação AA no tema ${scheme === "light" ? "claro" : "escuro"}`, async ({
    page,
    browser,
  }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    const ana = await confirmedAccount("Ana");
    await signIn(page, ana);
    await page.getByTestId("organizer-switcher").click();
    await expect(page.getByRole("listbox")).toBeVisible();
    await expectNoViolations(page, "seletor vazio aberto");
    await page.keyboard.press("Escape");

    await createOrganizer(page, "Casa");
    await expectNoViolations(page, "início do compartilhado");
    await openMembers(page);
    const other = await confirmedAccount("Beto");
    await invite(page, other.email);
    await expectNoViolations(page, "membros com convite pendente");
    await page.getByTestId("invite-button").click();
    await expect(page.getByTestId("invite-dialog")).toBeVisible();
    await expectNoViolations(page, "diálogo de convite");
    await page.keyboard.press("Escape");
    await page.getByTestId("delete-organizer").click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await expectNoViolations(page, "confirmação de apagar");
    await page.keyboard.press("Escape");

    const context = await browser.newContext({ colorScheme: scheme, reducedMotion: "reduce" });
    const guest = await context.newPage();
    await guest.goto(await invitationLinkFor(other.email));
    await expect(guest.getByTestId("invitation-welcome")).toBeVisible();
    await expectNoViolations(guest, "convite sem ter entrado");
    await guest.getByTestId("invitation-sign-in").click();
    await expect(guest.getByTestId("invite-banner")).toBeVisible();
    await expectNoViolations(guest, "entrar com a faixa de convite");
    await context.close();
  });
}

test("criar organizador, convidar e sair só com o teclado", async ({ page, browser }) => {
  const ana = await confirmedAccount("Ana");
  const beto = await confirmedAccount("Beto");
  await signIn(page, ana);
  await expect(page.getByTestId("fab-add")).toBeVisible();

  // Create "Casa" from the switcher.
  await tabUntil(page, "organizer-switcher");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("organizer-option-Pessoal")).toBeFocused();
  await tabUntil(page, "create-organizer");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("organizer-name-input")).toBeFocused();
  await page.keyboard.type("Casa");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("organizer-name")).toHaveText("Casa");
  // Intent 261220 (FR2.3): the offer to invite opens on the email; Esc is "Agora não".
  await expect(page.getByTestId("invite-email-input")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("invite-dialog")).toHaveCount(0);

  // Invite Beto from the Members tab.
  await tabUntil(page, "tab-members");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/membros$/);
  await tabUntil(page, "invite-button");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("invite-email-input")).toBeFocused();
  await page.keyboard.type(beto.email);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("invite-sent")).toHaveText(`Convite enviado para ${beto.email}`);
  await expect(page.getByTestId("invite-sent")).toBeFocused();
  await tabUntil(page, "invite-done");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("invite-button")).toBeFocused();

  // Beto accepts and leaves with the keyboard; the dialog starts on "Cancelar".
  const asBeto = await acceptInNewContext(browser, beto, "Casa");
  const member = asBeto.page;
  await tabUntil(member, "tab-members");
  await member.keyboard.press("Enter");
  await expect(member).toHaveURL(/\/membros$/);
  await tabUntil(member, "leave-organizer");
  await member.keyboard.press("Enter");
  await expect(member.getByTestId("confirm-dialog-cancel")).toBeFocused();
  await member.keyboard.press("Tab");
  await expect(member.getByTestId("confirm-dialog-confirm")).toBeFocused();
  await member.keyboard.press("Enter");
  await expect(member).toHaveURL(/\/inicio$/);
  await expect(member.getByTestId("organizer-name")).toHaveText("Pessoal");
  await asBeto.context.close();
});
