import { defineConfig, devices } from "@playwright/test";
import { consentStorageState } from "./e2e/support/consent-state";

// End-to-end check of homologação after each publication (cicd-pipeline.md, stage 7). It uses
// the fixed, already confirmed test account: no sign-up and no email (docs/operacao/ambientes.md).
export default defineConfig({
  testDir: "./e2e/homologacao",
  outputDir: "./coverage/playwright-homologacao",
  workers: 1,
  retries: 1,
  reporter: [["list"]],
  timeout: 60_000,
  use: {
    baseURL: process.env.E2E_BASE_URL,
    // Intent 261211 (NFR5): the cookie notice already accepted for the published host.
    storageState: consentStorageState(process.env.E2E_BASE_URL),
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Pixel 7"], browserName: "chromium" } }],
});
