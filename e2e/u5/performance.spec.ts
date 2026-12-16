import { expect, test } from "@playwright/test";
import { currentMonth } from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";
import { addTransactions } from "../support/overview";

// AC3.1.3, NFR1.17, BR19.14: with simulated 4G, the home with the BalanceCard and the month list
// is usable (balance shown and (+) ready) in up to 3 s, median of 3 loads.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("início utilizável em até 3 s com 4G simulado (AC3.1.3)", async ({ page }) => {
  const account = await confirmedAccount("Ana");
  await signIn(page, account);
  await addTransactions(
    account.email,
    "Pessoal",
    Array.from({ length: 60 }, (_, i) => ({
      amountCents: 1_000 + i,
      category: i % 2 === 0 ? "Mercado" : "Alimentação",
      occurredOn: `${currentMonth()}-${String((i % 28) + 1).padStart(2, "0")}`,
    })),
  );

  // Lighthouse's mobile 4G: 150 ms round trip, 1.6 Mbps down, 750 kbps up (as in U3).
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });

  const durations: number[] = [];
  for (let i = 0; i < 3; i += 1) {
    const started = Date.now();
    await page.goto("/inicio", { waitUntil: "commit" });
    // Intent 261206, U4 (BR7.2): the top of the organizer shows "Saídas do mês".
    await expect(page.getByTestId("balance-expense")).toBeVisible();
    await expect(page.getByTestId("transaction-row").first()).toBeVisible();
    await expect(page.getByTestId("fab-add")).toBeEnabled();
    durations.push(Date.now() - started);
  }
  durations.sort((a, b) => a - b);
  test.info().annotations.push({ type: "home-ms", description: durations.join(", ") });
  expect(durations[1]).toBeLessThanOrEqual(3_000);
});
