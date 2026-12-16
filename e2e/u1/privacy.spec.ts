import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { signUpAndConfirm } from "../support/account";

// NFR14.1, NFR4.2, NFR7.2, NFR7.3: session in server-written cookies only, nothing for the
// page's JavaScript, no third party, no personal data in URLs and no private variable in the
// browser bundle.
const PRIVATE_VARIABLES = [
  "DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "AUTH_ATTEMPT_HMAC_SECRET",
  // U3 (NFR4.6): the SMTP credentials of the invitations and the SMTP health-check token.
  "SMTP_HOST",
  "SMTP_USER",
  "SMTP_PASSWORD",
  "INVITE_FROM",
  "HEALTH_CHECK_TOKEN",
];

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

test("sessão, terceiros, URLs e pacote do navegador", async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL ?? "http://localhost:3000").origin;
  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));
  const visited: string[] = [];
  page.on("framenavigated", (frame) => visited.push(frame.url()));

  const account = await signUpAndConfirm(page);
  await page.getByTestId("fab-add").click();
  await page.getByTestId("amount-input").fill("50,00");
  await page.getByTestId("category-chip-Alimentação").click();
  await page.getByTestId("record-button").click();
  await expect(page.getByTestId("toast")).toHaveText("Gasto registrado.");
  await page.getByTestId("profile-link").click();
  await expect(page.getByTestId("profile-email")).toHaveText(account.email);

  // Cookies: every session cookie is HttpOnly, Secure and SameSite=Lax.
  const cookies = await context.cookies();
  const session = cookies.filter((cookie) => cookie.name.startsWith("sb-"));
  expect(session.length).toBeGreaterThan(0);
  for (const cookie of session) {
    expect(cookie, cookie.name).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
      path: "/",
    });
  }
  expect(await page.evaluate(() => document.cookie)).not.toContain("sb-");

  // Storage: no token for the page's JavaScript.
  const storage = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
  expect(storage).not.toMatch(/sb-|eyJ|access_token|refresh_token/);

  // No request to another domain (fonts and icons are served by the app; no Supabase client).
  const foreign = requested.filter((url) => !url.startsWith(origin) && !url.startsWith("data:"));
  expect(foreign).toEqual([]);

  // No URL with the email, the name or the amount.
  for (const url of [...requested, ...visited]) {
    const decoded = decodeURIComponent(url);
    expect(decoded).not.toContain(account.email);
    expect(decoded).not.toContain(account.displayName);
    expect(decoded).not.toMatch(/50,00|amountCents=/);
  }

  // No private variable, by name or by value, in the files sent to the browser.
  const values = PRIVATE_VARIABLES.map((name) => process.env[name]).filter(
    (v): v is string => !!v && v.length > 8,
  );
  const bundle = filesUnder(join(process.cwd(), ".next", "static"))
    .filter((file) => /\.(js|css|html|json)$/.test(file))
    .map((file) => readFileSync(file, "utf8"));
  expect(bundle.length).toBeGreaterThan(0);
  for (const content of bundle) {
    for (const name of PRIVATE_VARIABLES) expect(content).not.toContain(name);
    for (const value of values) expect(content).not.toContain(value);
  }
});
