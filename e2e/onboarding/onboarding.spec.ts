import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { confirmationLinkFor, invitationLinkFor } from "../../tests/support/mail";
import { acceptOnBeforeYouStart } from "../support/account";
import { submitSignIn } from "../support/account-flows";
import { acceptConsent } from "../support/income-split";
import { expectNoViolations } from "../support/month-income";
import { confirmedAccount, JOINED, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261220 (NFR1, NFR3, NFR4): the guided onboarding end to end, for who invites, for who is
// invited and for who uses it alone, with axe on each new screen.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

const ACCESSIBLE = (screen: string) => `${screen} (onboarding)`;

/** Signs in for the first time and accepts the legal texts; a new account then sees the steps. */
async function arrive(page: Page, displayName: string) {
  const account = await confirmedAccount(displayName);
  await submitSignIn(page, account, /\/antes-de-comecar$/);
  await acceptOnBeforeYouStart(page);
  await expect(page).toHaveURL(/\/boas-vindas$/);
  await expect(page.getByTestId("guided-title")).toHaveText("Como você vai usar?");
  return account;
}

/** The share sheet of the phone: keeps what was shared, and can be refused as a closed one. */
async function fakeShare(page: Page) {
  await page.addInitScript(() => {
    const shared: ShareData[] = [];
    Object.assign(window, { shared });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async (data: ShareData) => {
        shared.push(data);
        if (shared.length === 1) throw new DOMException("closed", "AbortError");
      },
    });
  });
}

/** Creates "Casa" and invites `email` by the guided steps, ending on the result of the invitation. */
async function inviteByTheSteps(page: Page, email: string) {
  await page.getByTestId("usage-shared").click();
  await page.getByTestId("guided-suggestion").click();
  await page.getByTestId("guided-create").click();
  await expect(page.getByTestId("guided-title")).toHaveText("Convide para Casa");
  await page.getByTestId("invite-email-input").fill(email);
  await page.getByTestId("invite-send").click();
  await expect(page.getByTestId("invite-sent")).toHaveText(`Convite enviado para ${email}`);
}

async function informIncome(page: Page, amount: string) {
  await page.getByTestId("guided-income").click();
  await page.getByTestId("income-source-name-input").fill("Salário");
  await page.getByTestId("amount-input").fill(amount);
  await page.getByTestId("income-source-save").click();
  await expect(page.getByTestId("guided-steps")).toHaveAttribute("data-step", "summary");
}

test("quem convida: até o convite em 4 toques e 2 campos, com o cartão em espera (FR1, FR2, FR3, FR5, NFR1)", async ({
  page,
}) => {
  await fakeShare(page);
  await arrive(page, "Ana");
  await expectNoViolations(page, ACCESSIBLE("como você vai usar"));

  const counted = { taps: 0, fields: 0 };
  const tap = async (testId: string) => {
    counted.taps += 1;
    await page.getByTestId(testId).click();
  };
  await tap("usage-shared");
  await expect(page.getByTestId("guided-position")).toHaveText("Passo 2 de 4");
  await expect(page.getByTestId("guided-title")).toBeFocused();
  await expectNoViolations(page, ACCESSIBLE("criar organizador"));
  // The name: one field, filled by the suggestion.
  counted.fields += 1;
  await tap("guided-suggestion");
  await expect(page.getByTestId("guided-organizer-name")).toHaveValue("Casa");
  await tap("guided-create");
  await expect(page.getByTestId("guided-position")).toHaveText("Passo 3 de 4");
  await expectNoViolations(page, ACCESSIBLE("convidar"));
  const email = `e2e-${randomUUID()}@teste.local`;
  counted.fields += 1;
  await page.getByTestId("invite-email-input").fill(email);
  await tap("invite-send");
  await expect(page.getByTestId("invite-sent")).toHaveText(`Convite enviado para ${email}`);
  expect(counted).toEqual({ taps: 4, fields: 2 });
  await expectNoViolations(page, ACCESSIBLE("convite enviado"));

  // FR3.2, FR3.3: closing the share sheet says nothing; sharing hands over the link of the email.
  await page.getByTestId("invite-share").click();
  await expect(page.getByTestId("share-status")).toBeEmpty();
  await page.getByTestId("invite-share").click();
  const link = await invitationLinkFor(email);
  const shared = await page.evaluate(() => (window as unknown as { shared: ShareData[] }).shared);
  expect(shared).toHaveLength(2);
  expect(shared[1]).toEqual({
    url: link,
    text: expect.stringContaining(`Ana convidou você para o organizador Casa`),
  });
  expect(shared[1]?.text).toContain(email);

  // FR1.6: closing the app here and coming back goes on from the income, asking nothing again.
  await page.goto("/painel");
  await expect(page).toHaveURL(/\/boas-vindas$/);
  await expect(page.getByTestId("guided-position")).toHaveText("Passo 4 de 4");
  await expect(page.getByTestId("split-explanation")).toBeVisible();
  await expectNoViolations(page, ACCESSIBLE("renda"));
  await informIncome(page, "3000,00");
  await expect(page.getByTestId("guided-split-later")).toBeVisible();
  await expectNoViolations(page, ACCESSIBLE("fim dos passos"));
  await page.getByTestId("guided-finish").click();

  // FR5.3: the card waits for the other person.
  await expect(page).toHaveURL(/\/painel$/);
  const step = page.getByTestId("first-step-invite");
  await expect(step).toHaveAttribute("data-state", "waiting");
  await expect(step).toContainText(`Convite enviado para ${email}, vale até `);
  await expectNoViolations(page, ACCESSIBLE("painel com o cartão"));

  // FR6.1: Lançamentos says the same, without the button of a new invitation.
  await page.goto("/inicio");
  await expect(page.getByTestId("alone-invitation")).toContainText(email);
  await expectNoViolations(page, ACCESSIBLE("lançamentos com uma pessoa só"));
});

test("quem é convidado sem conta: do convite à Divisão liberada dos dois lados (FR4, FR6)", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  await arrive(page, "Ana");
  const beto = {
    email: `e2e-${randomUUID()}@teste.local`,
    password: "Senha1234beto",
    displayName: "Beto",
  };
  await inviteByTheSteps(page, beto.email);
  await page.getByTestId("guided-continue").click();
  await informIncome(page, "3000,00");
  await page.getByTestId("guided-finish").click();
  await expect(page).toHaveURL(/\/painel$/);

  const context = await browser.newContext();
  const laptop = await context.newPage();
  await laptop.goto(await invitationLinkFor(beto.email));
  await expect(laptop).toHaveURL(/\/convite$/);
  await expect(laptop.getByTestId("invitation-who")).toHaveText("Ana convidou você para Casa");
  // NFR2: the invited email is not shown to whoever only has the link.
  await expect(laptop.locator("body")).not.toContainText(beto.email);
  await expectNoViolations(laptop, ACCESSIBLE("convite sem ter entrado"));
  await laptop.getByTestId("invitation-sign-up").click();
  await laptop.getByTestId("signup-email").fill(beto.email);
  await laptop.getByTestId("signup-password").fill(beto.password);
  await laptop.getByTestId("signup-name").fill(beto.displayName);
  await laptop.getByTestId("signup-acceptance-box").check();
  await laptop.getByTestId("signup-submit").click();
  await expect(laptop.getByTestId("signup-sent")).toBeVisible();

  // Confirmed on another device, which never had the cookie of the invitation.
  const phoneContext = await browser.newContext();
  const phone = await phoneContext.newPage();
  await phone.goto(await confirmationLinkFor(beto.email, 2));
  await expect(phone).toHaveURL(JOINED);
  await expect(phone.getByTestId("joined-title")).toHaveText("Você entrou em Casa");
  await expect(phone.getByTestId("joined-members")).toHaveText("Ana já está aqui.");
  await expectNoViolations(phone, ACCESSIBLE("você entrou"));
  const joined = phone.url();

  // NFR1: the organizer is one tap away.
  await phone.getByTestId("joined-open").click();
  await expect(phone).toHaveURL(/\/inicio$/);
  await expect(phone.getByTestId("organizer-name")).toHaveText("Casa");

  // FR4.3, FR4.4: the income, without the question nor the steps of who invites.
  await phone.goto(joined);
  await phone.getByTestId("joined-income").click();
  await expect(phone.getByTestId("guided-position")).toHaveText("Último passo");
  await informIncome(phone, "2000,00");
  await phone.getByTestId("guided-open-split").click();
  await expect(phone).toHaveURL(/\/divisao$/);
  await expect(phone.getByTestId("split-explanation")).toBeVisible();
  await expectNoViolations(phone, ACCESSIBLE("divisão em espera"));
  await acceptConsent(phone);

  // Ana: the card says who entered and leads to her own part.
  await page.goto("/painel");
  await expect(page.getByTestId("first-step-invite")).toContainText("Beto entrou");
  await page.getByTestId("first-step-go-consent").click();
  await expect(page).toHaveURL(/\/divisao$/);
  await acceptConsent(page);
  for (const side of [page, phone]) {
    await side.goto("/divisao");
    await expect(side.getByTestId("split-panel")).not.toHaveAttribute("data-status", "missing");
  }
  // FR5.4: everything done, the card leaves by itself.
  await page.goto("/painel");
  await expect(page.getByTestId("person-balance")).toBeVisible();
  await expect(page.getByTestId("first-steps-card")).toHaveCount(0);
  await context.close();
  await phoneContext.close();
});

test("só para mim: pular, retomar e mudar de ideia (FR1.2, FR1.5, FR1.6, FR5.6)", async ({
  page,
}) => {
  await arrive(page, "Caio");
  await page.getByTestId("usage-solo").click();
  await expect(page.getByTestId("guided-position")).toHaveText("Passo 2 de 2");
  await expect(page.getByTestId("income-solo-text")).toBeVisible();
  // Back in the middle: the same step, not the question again.
  await page.goto("/painel");
  await expect(page).toHaveURL(/\/boas-vindas$/);
  await expect(page.getByTestId("guided-title")).toHaveText("Informe sua renda");
  await page.getByTestId("guided-skip").click();
  await expect(page.getByTestId("guided-title")).toHaveText("Por enquanto é isso");
  await page.getByTestId("guided-finish").click();
  await expect(page).toHaveURL(/\/painel$/);

  // The card brings the income back, and the way to share it with someone.
  await page.getByTestId("first-step-go-income").click();
  await expect(page).toHaveURL(/\/boas-vindas\?passo=renda$/);
  await informIncome(page, "2500,00");
  await page.getByTestId("guided-finish").click();
  await expect(page).toHaveURL(/\/painel$/);
  await expect(page.getByTestId("first-step-income")).toHaveAttribute("data-state", "done");
  await page.getByTestId("first-steps-share").click();
  await page.getByTestId("guided-organizer-name").fill("Viagem");
  await page.getByTestId("guided-create").click();
  await expect(page.getByTestId("guided-title")).toHaveText("Convide para Viagem");
  await page.getByTestId("guided-defer").click();
  await expect(page).toHaveURL(/\/painel$/);
  await expect(page.getByTestId("first-steps-card")).toHaveAttribute("data-path", "shared");
});

test("convite de outro email: sair, entrar com a conta certa e cair no organizador (FR4.5)", async ({
  page,
  browser,
}) => {
  await arrive(page, "Ana");
  const beto = await confirmedAccount("Beto");
  await inviteByTheSteps(page, beto.email);

  const context = await browser.newContext();
  const other = await context.newPage();
  await signIn(other, await confirmedAccount("Caio"));
  await other.goto(await invitationLinkFor(beto.email));
  await expect(other.getByTestId("invitation-other_email")).toHaveText(
    `Este convite foi enviado para ${beto.email}`,
  );
  await expectNoViolations(other, ACCESSIBLE("convite de outro email"));
  await other.getByTestId("invitation-switch-account").click();
  await expect(other.getByTestId("invitation-welcome")).toBeVisible();
  await other.getByTestId("invitation-sign-in").click();
  await other.getByTestId("signin-email").fill(beto.email);
  await other.getByTestId("signin-password").fill(beto.password);
  await other.getByTestId("signin-submit").click();
  // Beto never accepted the legal texts: they come first, and the invitation goes on after them.
  await expect(other).toHaveURL(/\/antes-de-comecar$/);
  await acceptOnBeforeYouStart(other);
  await expect(other).toHaveURL(JOINED);
  await expect(other.getByTestId("joined-title")).toHaveText("Você entrou em Casa");
  await context.close();
});

test("os textos por aceitar vêm antes do convite aberto, que não se perde (FR4.2, NFR2)", async ({
  page,
  browser,
}) => {
  await arrive(page, "Ana");
  const beto = await confirmedAccount("Beto");
  await inviteByTheSteps(page, beto.email);

  // What the return from Google does: a session right away, with the texts still to accept.
  const context = await browser.newContext();
  const phone = await context.newPage();
  await submitSignIn(phone, beto, /\/antes-de-comecar$/);
  await phone.goto(await invitationLinkFor(beto.email));
  await expect(phone).toHaveURL(/\/antes-de-comecar$/);
  expect((await context.cookies()).some((cookie) => cookie.name === "invite_code")).toBe(true);
  await acceptOnBeforeYouStart(phone);
  await expect(phone).toHaveURL(JOINED);
  await context.close();
});

test("o cartão dispensado não volta em outro aparelho (FR5.4)", async ({ page, browser }) => {
  const dora = await arrive(page, "Dora");
  await page.getByTestId("guided-defer").click();
  await expect(page).toHaveURL(/\/painel$/);
  await expect(page.getByTestId("first-steps-card")).toBeVisible();
  await page.getByTestId("first-steps-dismiss").click();
  await expect(page.getByTestId("first-steps-card")).toHaveCount(0);

  const context = await browser.newContext();
  const phone = await context.newPage();
  await submitSignIn(phone, dora, /\/painel$/);
  await expect(phone.getByTestId("person-balance")).toBeVisible();
  await expect(phone.getByTestId("panel-expenses")).toContainText("Nenhum gasto em");
  await expect(phone.getByTestId("first-steps-card")).toHaveCount(0);
  await context.close();
});
