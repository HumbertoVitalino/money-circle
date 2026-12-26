import { expect, test } from "@playwright/test";
import { submitSignIn } from "../support/account-flows";
import { acceptOnBeforeYouStart } from "../support/account";
import { expectNoViolations } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts } from "../support/organizers";
import { expectNoSidewaysScroll, SMALL_PHONE } from "../support/screens";

// Intent 261214, U4 (FR6.1, FR6.3, FR7.1, NFR1, NFR2, NFR7): the account and entry screens in the
// Aconchego identity. In both themes axe finds nothing, and nothing scrolls sideways on a phone of
// 360 px; on a computer they stay in the central column of up to 480 px.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

/** The pages anyone can open, each with the element that says it is ready. */
const PUBLIC_PAGES = [
  ["/entrar", "signin-form"],
  ["/criar-conta", "signup-form"],
  ["/recuperar-senha", "recovery-form"],
  ["/convite", "invitation-notice"],
  ["/termos-de-uso", "legal-page-terms"],
] as const;

for (const scheme of ["light", "dark"] as const) {
  const theme = scheme === "light" ? "claro" : "escuro";

  test(`as telas de entrada passam no axe e cabem em 360 px no tema ${theme} (NFR1, NFR2, NFR7)`, async ({
    page,
  }) => {
    await page.setViewportSize(SMALL_PHONE);
    await page.emulateMedia({ colorScheme: scheme });
    for (const [path, ready] of PUBLIC_PAGES) {
      await page.goto(path);
      await expect(page.getByTestId(ready)).toBeVisible();
      await expectNoSidewaysScroll(page, path);
      await expectNoViolations(page, path);
    }
  });

  test(`antes de começar e as boas-vindas passam no axe e cabem em 360 px no tema ${theme} (FR7.1, NFR2, NFR7)`, async ({
    page,
  }) => {
    await page.setViewportSize(SMALL_PHONE);
    await page.emulateMedia({ colorScheme: scheme });
    await submitSignIn(page, await confirmedAccount("Nina"), /\/antes-de-comecar$/);
    await expect(page.getByTestId("before-you-start")).toBeVisible();
    await expectNoSidewaysScroll(page, "antes de começar");
    await expectNoViolations(page, "antes de começar");

    await acceptOnBeforeYouStart(page);
    await expect(page).toHaveURL(/\/boas-vindas$/);
    // Intent 261220 (FR1.2): the guided steps took the place of the welcome, and keep its greeting.
    const welcome = page.getByTestId("guided-steps");
    await expect(welcome.getByTestId("guided-welcome")).toHaveText("Que bom ter você aqui!");
    await expect(welcome.getByRole("heading", { level: 1 })).toHaveText("Como você vai usar?");
    await expect(welcome.getByTestId("brand-mascot")).toHaveAttribute("data-pose", "playing");
    await expectNoSidewaysScroll(page, "boas-vindas");
    await expectNoViolations(page, "boas-vindas");
  });
}

test("Entrar tem a assinatura, o botão de tema no canto e as ações na ordem do mockup (FR4.3, FR6.1)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/entrar");
  const signature = page.getByTestId("brand-lockup");
  await expect(signature).toHaveText("orçabeto");
  const face = await signature.getByTestId("brand-mascot").boundingBox();
  expect(Math.round(face!.width)).toBe(72);
  await expect(page.getByText("Seu dinheiro em ordem. Sozinho ou junto.")).toBeVisible();

  const toggle = await page.getByTestId("theme-toggle").boundingBox();
  expect(toggle!.x + toggle!.width).toBeGreaterThan(page.viewportSize()!.width - 40);
  expect(toggle!.y).toBeLessThan(80);

  // Entrar in apricot (#DB6B31), then Google, "Esqueci minha senha" and "Criar conta" below it.
  await expect(page.getByTestId("signin-submit")).toHaveCSS(
    "background-color",
    "rgb(219, 107, 49)",
  );
  const tops: number[] = [];
  for (const id of ["signin-submit", "google-sign-in", "forgot-password", "go-sign-up"]) {
    tops.push((await page.getByTestId(id).boundingBox())!.y);
  }
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  // Targets of at least 44 px for the three actions (accessibility-checklist.md).
  for (const id of ["signin-submit", "google-sign-in", "forgot-password"]) {
    expect((await page.getByTestId(id).boundingBox())!.height, id).toBeGreaterThanOrEqual(44);
  }
});

test("no computador as telas de entrada ficam na coluna de até 480 px, sem rolagem horizontal (FR6.3, NFR7)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const [path, ready] of PUBLIC_PAGES) {
    await page.goto(path);
    const box = await page.getByTestId(ready).boundingBox();
    expect(box!.width, path).toBeLessThanOrEqual(480);
    await expectNoSidewaysScroll(page, path);
  }
});
