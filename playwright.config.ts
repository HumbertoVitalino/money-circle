import { defineConfig, devices } from "@playwright/test";
import { loadLocalEnv } from "./scripts/local-env.mjs";

// End-to-end tests run against `next build` + `next start` and the local Supabase (Docker).
// Confirmation emails are read from the local Supabase mail catcher (see e2e/support/mail.ts).
loadLocalEnv();

const PORT = 3000;
const baseURL = process.env.APP_ORIGIN ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  // The homologação check runs only from deliver.yml (playwright.homologacao.config.ts).
  testIgnore: ["**/homologacao/**"],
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
