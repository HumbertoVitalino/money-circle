import { defineConfig, devices } from "@playwright/test";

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
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Pixel 7"], browserName: "chromium" } }],
});
