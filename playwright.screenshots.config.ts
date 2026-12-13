import { defineConfig, devices } from "@playwright/test";
import { loadLocalEnv } from "./scripts/local-env.mjs";

// Intent 261211 (FR2.5, NFR4, NFR6): `npm run shots:landing` takes the screenshots of the landing
// page from the app and the Supabase running LOCALLY, with a fictitious couple made for it. It is
// not a test and never runs in the CI (playwright.config.ts ignores e2e/screenshots). Nothing comes
// from homologação or production.
loadLocalEnv();

const PORT = 3000;
const baseURL = process.env.APP_ORIGIN ?? `http://localhost:${PORT}`;
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(new URL(baseURL).origin)) {
  throw new Error(`shots:landing runs only against the local app, not ${baseURL}`);
}

export default defineConfig({
  testDir: "./e2e/screenshots",
  globalSetup: "./e2e/global-setup.ts",
  outputDir: "./coverage/playwright-screenshots",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 180_000,
  use: {
    baseURL,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    colorScheme: "light",
    reducedMotion: "reduce",
  },
  projects: [{ name: "pixel-7", use: { ...devices["Pixel 7"], browserName: "chromium" } }],
  webServer: {
    command: "npm run build && npm run start",
    url: `${baseURL}/api/saude`,
    reuseExistingServer: true,
    timeout: 300_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
