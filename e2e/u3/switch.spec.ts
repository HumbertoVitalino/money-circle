import { expect, test } from "@playwright/test";
import {
  confirmedAccount,
  createOrganizer,
  recordExpense,
  resetAuthAttempts,
  signIn,
} from "../support/organizers";

// NFR1.9: switching organizers takes at most 1 s with simulated 4G, median of 5. NFR2.3: in a
// shared organizer the quick record still takes three actions and goes to it.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("trocar de organizador em até 1 s com 4G simulado", async ({ page }) => {
  const ana = await confirmedAccount("Ana");
  await signIn(page, ana);
  await createOrganizer(page, "Casa");

  // Lighthouse's mobile 4G: 150 ms round trip, 1.6 Mbps down, 750 kbps up.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });

  const durations: number[] = [];
  for (let i = 0; i < 5; i += 1) {
    const target = i % 2 === 0 ? "Pessoal" : "Casa";
    await page.getByTestId("organizer-switcher").click();
    const option = page.getByTestId(`organizer-option-${target}`);
    await expect(option).toBeVisible();
    const started = Date.now();
    await option.click();
    await expect(page.getByTestId("organizer-name")).toHaveText(target);
    await expect(page.getByTestId("month-title")).toBeVisible();
    durations.push(Date.now() - started);
  }
  durations.sort((a, b) => a - b);
  test.info().annotations.push({ type: "switch-ms", description: durations.join(", ") });
  expect(durations[2]).toBeLessThanOrEqual(1_000);
});

test("registrar no compartilhado pelo caminho mínimo", async ({ page }) => {
  const ana = await confirmedAccount("Ana");
  await signIn(page, ana);
  await createOrganizer(page, "Casa");
  await recordExpense(page, "25,00");
  await expect(page.getByTestId("organizer-name")).toHaveText("Casa");
  await expect(page.getByTestId("transaction-row")).toHaveCount(1);
  await expect(page.getByTestId("transaction-row").first()).toContainText("Ana");

  // The record went to Casa, not to Pessoal.
  await page.getByTestId("organizer-switcher").click();
  await page.getByTestId("organizer-option-Pessoal").click();
  await expect(page.getByTestId("organizer-name")).toHaveText("Pessoal");
  await expect(page.getByTestId("empty-state")).toBeVisible();
});
