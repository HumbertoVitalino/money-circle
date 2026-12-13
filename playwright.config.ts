import { defineConfig, devices } from "@playwright/test";
import { consentStorageState } from "./e2e/support/consent-state";
import { loadLocalEnv } from "./scripts/local-env.mjs";

// End-to-end tests run against `next build` + `next start` and the local Supabase (Docker).
// Confirmation emails are read from the local Supabase mail catcher (see e2e/support/mail.ts).
loadLocalEnv();

const PORT = 3000;
const baseURL = process.env.APP_ORIGIN ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  // The homologação check runs only from deliver.yml (playwright.homologacao.config.ts); the
  // landing screenshots only from `npm run shots:landing` (intent 261211).
  testIgnore: ["**/homologacao/**", "**/screenshots/**"],
  globalSetup: "./e2e/global-setup.ts",
  outputDir: "./coverage/playwright",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [["list"]],
  timeout: 60_000,
  use: {
    baseURL,
    // Intent 261211 (NFR5): the cookie notice already accepted, so the existing specs never meet
    // it; the notice's own specs start from a clean context.
    storageState: consentStorageState(baseURL),
    trace: "retain-on-failure",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Pixel 7"], browserName: "chromium" },
    },
  ],
  webServer: {
    command: "npm run build && npm run start",
    url: `${baseURL}/api/saude`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
