import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { confirmationLinkFor, invitationLinkFor } from "../../tests/support/mail";
import {
  confirmedAccount,
  createOrganizer,
  invite,
  JOINED,
  openMembers,
  resetAuthAttempts,
  signIn,
  withAdmin,
} from "../support/organizers";

// U3 end to end (F4, F5, BR10.4–BR10.6, NFR14.4): invite, read the email in the catcher, accept
// with another account (signing up through the link, confirming on another device), the
// invitation for another email and an expired one.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("convidar, ler o email, criar a conta pelo link e entrar no compartilhado", async ({
  page,
  browser,
}) => {
  const ana = await confirmedAccount("Ana");
  await signIn(page, ana);
  await createOrganizer(page, "Casa");
  await openMembers(page);
  const beto = {
    email: `e2e-${randomUUID()}@teste.local`,
    password: "Senha1234beto",
    displayName: "Beto",
  };
  await invite(page, beto.email);
  await expect(page.getByTestId(`invitation-row-${beto.email}`)).toBeVisible();

  const link = await invitationLinkFor(beto.email);
  const context = await browser.newContext();
  const betoPage = await context.newPage();
  const urls: string[] = [];
  betoPage.on("framenavigated", (frame) => urls.push(frame.url()));
  await betoPage.goto(link);
  // Intent 261220 (FR4.1): the invitation has its own screen, with both ways in.
  await expect(betoPage).toHaveURL(/\/convite$/);
  await expect(betoPage.getByTestId("invitation-who")).toHaveText("Ana convidou você para Casa");
  await betoPage.getByTestId("invitation-sign-in").click();
  await expect(betoPage).toHaveURL(/\/entrar$/);
  await expect(betoPage.getByTestId("invite-banner")).toHaveText("Ana convidou você para Casa");

  // The code is kept in a short-lived, server-only cookie (NFR14.4), not in the address.
  const cookie = (await context.cookies()).find((c) => c.name === "invite_code");
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });
  expect(cookie!.expires * 1000 - Date.now()).toBeLessThanOrEqual(3_600_000 + 5_000);
  const code = link.split("/").at(-1)!;
  // The redirect happens before the page: no page the browser shows has the code in its address.
  expect(urls.length).toBeGreaterThan(0);
  expect(urls.filter((url) => url.includes(code))).toEqual([]);

  await betoPage.getByTestId("go-sign-up").click();
  await expect(betoPage.getByTestId("invite-banner")).toHaveText("Ana convidou você para Casa");
  await betoPage.getByTestId("signup-email").fill(beto.email);
  await betoPage.getByTestId("signup-password").fill(beto.password);
  await betoPage.getByTestId("signup-name").fill(beto.displayName);
  await betoPage.getByTestId("signup-acceptance-box").check();
  await betoPage.getByTestId("signup-submit").click();
  await expect(betoPage.getByTestId("signup-sent")).toBeVisible();

  // The confirmation is opened on "another device": a context without the cookie.
  // The first email to Beto is the invitation; the second, the confirmation.
  const confirmation = await confirmationLinkFor(beto.email, 2);
  expect(confirmation).toContain(`/auth/confirmar/convite/${code}?token_hash=`);
  const otherDevice = await browser.newContext();
  const phone = await otherDevice.newPage();
  await phone.goto(confirmation);
  // Intent 261220 (FR4.3): the acceptance leads to the confirmation.
  await expect(phone).toHaveURL(JOINED);
  await expect(phone.getByTestId("joined-title")).toHaveText("Você entrou em Casa");
  await phone.goto("/inicio");
  await expect(phone.getByTestId("organizer-name")).toHaveText("Casa");
  await phone.getByTestId("organizer-switcher").click();
  await expect(phone.getByRole("option")).toHaveText([/^Pessoal/, /^Casa/]);

  // Ana now sees Beto among the members, and the invitation is gone.
  await page.reload();
  await expect(page.getByTestId("member-row-Beto")).toBeVisible();
  await expect(page.getByTestId(`invitation-row-${beto.email}`)).toHaveCount(0);
  await context.close();
  await otherDevice.close();
});

test("convite aberto com a conta de outro email", async ({ page, browser }) => {
  const ana = await confirmedAccount("Ana");
  const caio = await confirmedAccount("Caio");
  await signIn(page, ana);
  await createOrganizer(page, "Casa");
  await openMembers(page);
  const invited = `e2e-${randomUUID()}@teste.local`;
  await invite(page, invited);

  const context = await browser.newContext();
  const caioPage = await context.newPage();
  await signIn(caioPage, caio);
  await caioPage.goto(await invitationLinkFor(invited));
  await expect(caioPage.getByTestId("invitation-other_email")).toHaveText(
    `Este convite foi enviado para ${invited}`,
  );
  await caioPage.goto("/inicio");
  await caioPage.getByTestId("organizer-switcher").click();
  await expect(caioPage.getByRole("option")).toHaveText([/^Pessoal/]);
  await context.close();
});

test("convite vencido", async ({ page, browser }) => {
  const ana = await confirmedAccount("Ana");
  await signIn(page, ana);
  await createOrganizer(page, "Casa");
  await openMembers(page);
  const invited = `e2e-${randomUUID()}@teste.local`;
  await invite(page, invited);
  // Loading the members screen deletes the expired invitations (BR10.8): wait for the refresh
  // after sending, then leave the screen, so a late reload cannot delete this one once it is
  // moved back in time and the link answers "expired", not "not found".
  await expect(page.getByTestId(`invitation-row-${invited}`)).toBeVisible();
  await page.goto("/inicio");
  // Eight days later (the migration owner moves the dates back).
  await withAdmin(
    (sql) => sql`update app.invitation set sent_at = now() - interval '8 days',
                 expires_at = now() - interval '1 day' where invited_email = ${invited}`,
  );

  const context = await browser.newContext();
  const other = await context.newPage();
  await other.goto(await invitationLinkFor(invited));
  await expect(other).toHaveURL(/\/convite$/);
  await expect(other.getByTestId("invitation-expired")).toHaveText(
    "Este convite expirou. Peça um novo para quem convidou você.",
  );
  await context.close();
});
